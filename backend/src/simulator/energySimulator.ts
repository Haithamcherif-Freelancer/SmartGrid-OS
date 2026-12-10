import { EventEmitter } from 'events';
import { config } from '../config';
import { StoreRepository, normalizeHome } from '../data/storeRepository';
import { computeZoneHysteresisState, summarizeLoadShedding } from '../services/loadShedding';
import { calculateAvailableSurplusKwh, checkP2PTrigger, estimateRuntime } from '../services/p2pTrading';
import {
  BatteryPack,
  GridNotification,
  GridTelemetry,
  Home,
  P2PRequest,
  ZoneOperationalState,
} from '../types';

/**
 * Unified EnergySimulator
 *
 * Combines:
 *  - Bida physics: Gaussian solar bell-curve (06:00-20:00, peak 13:00),
 *    weather factor, irradiance W/m^2, appliance surge testing,
 *    B2 -> B1 automatic support transfer, 48V LiFePO4 voltage/current/temp,
 *    runtime estimation, STEG grid import fallback, and WS telemetry events.
 *  - Haitham richness: Multi-home persistence, modular battery bank,
 *    hysteresis-protected custom zones & individual appliance duty-weighted loads,
 *    live energy accumulation, autonomous P2P buyer bid generation, and notifications.
 */
export class EnergySimulator extends EventEmitter {
  private isRunning = true;
  private simSpeed = 10; // 1x, 10x, 30x, 120x multiplier over base simMinutesPerTick
  private simHour = 10.5; // Starts at 10:30 AM (sunny charging)
  private simDay = 1;
  private weatherFactor = 1.0; // 1.0 sunny, 0.35 cloudy, 0.0 night
  private applianceSurgeW = 0;
  private peakLoadW = 0;
  private dailySolarKwh = 0;
  private monthlyGridImportKwh = 0;
  private monthlySolarOffsetKwh = 14.2;
  private accumulatedHouseKwh = 18.4;
  private deviceAccumulatedKwh: Record<string, number> = {};
  private zoneHysteresisStates: Record<string, ZoneOperationalState> = {};
  private lastP2PRequestAt = Date.now();
  private lastPersistAt = Date.now();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly repo: StoreRepository) {
    super();
    this.initAccumulatorsForActiveHome();
  }

  // ── Initialization ─────────────────────────────────────────────────────────

  public initAccumulatorsForActiveHome(): void {
    const home = this.repo.getActiveHome();
    const controlPct = this.getPrimaryGroupPct(home);

    for (const zone of home.zones) {
      this.zoneHysteresisStates[zone.id] = computeZoneHysteresisState(zone, controlPct, null);
      for (const dev of zone.devices) {
        if (this.deviceAccumulatedKwh[dev.id] === undefined) {
          const nominalDaily = (dev.watts * dev.quantity * dev.hoursPerDay) / 1000;
          this.deviceAccumulatedKwh[dev.id] = parseFloat((nominalDaily * 0.4).toFixed(3));
        }
      }
    }
  }

  // ── Solar & Battery Helpers ────────────────────────────────────────────────

  private solarWatts(home: Home, hourDecimal: number): number {
    if (hourDecimal < 6 || hourDecimal > 20 || home.solarKwp <= 0) return 0;
    const peak = 13;
    const spread = 3.8;
    const peakW = home.solarKwp * 1000;
    const baseW = peakW * Math.exp(-Math.pow(hourDecimal - peak, 2) / (2 * Math.pow(spread, 2)));
    return baseW * this.weatherFactor;
  }

  private getPackGroups(home: Home): { primary: BatteryPack[]; buffer: BatteryPack[] } {
    const primary = home.batteries.filter(b => b.role === 'primary');
    const buffer = home.batteries.filter(b => b.role !== 'primary');

    if (primary.length === 0 && buffer.length > 0) {
      return { primary: [buffer[0]], buffer: buffer.slice(1) };
    }
    return { primary, buffer };
  }

  private groupWeightedPct(packs: BatteryPack[]): number {
    const cap = packs.reduce((s, p) => s + p.capacity, 0);
    if (cap <= 0) return 0;
    return packs.reduce((s, p) => s + p.capacity * p.level, 0) / cap;
  }

  private groupCapacity(packs: BatteryPack[]): number {
    return packs.reduce((s, p) => s + p.capacity, 0);
  }

  private getPrimaryGroupPct(home: Home): number {
    const { primary } = this.getPackGroups(home);
    return primary.length > 0 ? this.groupWeightedPct(primary) : home.level;
  }

  private getBufferGroupPct(home: Home): number {
    const { primary, buffer } = this.getPackGroups(home);
    if (buffer.length > 0) return this.groupWeightedPct(buffer);
    return primary.length > 0 ? this.groupWeightedPct(primary) : home.level;
  }

  /**
   * Apply delta kWh across a group of battery packs proportionally by capacity,
   * returning leftover kWh that couldn't be absorbed/supplied due to [0, maxCharge] bounds.
   */
  private applyDeltaToGroup(packs: BatteryPack[], deltaKwh: number, maxChargePct: number): number {
    if (packs.length === 0 || Math.abs(deltaKwh) < 1e-9) return deltaKwh;

    let remaining = deltaKwh;
    for (let iter = 0; iter < 3 && Math.abs(remaining) > 1e-7; iter++) {
      const eligible = packs.filter(p =>
        remaining > 0 ? p.level < maxChargePct - 1e-6 : p.level > 1e-6
      );
      if (eligible.length === 0) break;

      const eligibleCap = eligible.reduce((s, p) => s + p.capacity, 0);
      if (eligibleCap <= 0) break;

      let transferred = 0;
      for (const pack of eligible) {
        const share = remaining * (pack.capacity / eligibleCap);
        const currentKwh = (pack.level / 100) * pack.capacity;
        const maxKwh = (maxChargePct / 100) * pack.capacity;
        const nextKwh = Math.min(maxKwh, Math.max(0, currentKwh + share));
        const actualDelta = nextKwh - currentKwh;
        pack.level = parseFloat(((nextKwh / pack.capacity) * 100).toFixed(2));
        transferred += actualDelta;
      }
      remaining -= transferred;
      if (Math.abs(transferred) < 1e-8) break;
    }

    return remaining;
  }

  private syncHomeSummaryFromPacks(home: Home): void {
    const totalCap = home.batteries.reduce((s, p) => s + p.capacity, 0);
    home.capacity = parseFloat(totalCap.toFixed(2));
    home.level = totalCap > 0
      ? parseFloat((home.batteries.reduce((s, p) => s + p.capacity * p.level, 0) / totalCap).toFixed(2))
      : 0;
  }

  private refreshOffersForHome(home: Home): void {
    const store = this.repo.getStore();
    const availableKwh = calculateAvailableSurplusKwh(home);
    const existing = store.offers.find(o => o.homeId === home.id);
    if (existing) {
      existing.availableKwh = availableKwh;
      existing.pricePerKwh = home.sellPrice;
    } else if (availableKwh > 0) {
      store.offers.push({
        id: `offer-${Date.now()}`,
        homeId: home.id,
        availableKwh,
        pricePerKwh: home.sellPrice,
        createdAt: new Date().toISOString(),
      });
    }
  }

  public addNotification(input: Omit<GridNotification, 'id' | 'timestamp' | 'read'>): GridNotification {
    const store = this.repo.getStore();
    const notif: GridNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...input,
    };
    store.notifications.unshift(notif);
    if (store.notifications.length > 50) {
      store.notifications = store.notifications.slice(0, 50);
    }
    this.emit('notification', notif);
    return notif;
  }

  // ── Core Simulation Tick ───────────────────────────────────────────────────

  public tick(advanceClock = true): GridTelemetry {
    const store = this.repo.getStore();
    const home = this.repo.getActiveHome();

    // Scale simulated minutes by simSpeed / 10 (at 10x default, matches 5 sim-min/tick cleanly)
    const speedRatio = this.simSpeed / 10;
    const simMinutes = advanceClock ? config.simMinutesPerTick * speedRatio : 0;
    const tickH = simMinutes / 60;

    if (advanceClock) {
      this.simHour += tickH;
      if (this.simHour >= 24) {
        this.simHour -= 24;
        this.simDay += 1;
        this.dailySolarKwh = 0;
      }
    }

    // 1. Solar Generation
    const solarW = this.solarWatts(home, this.simHour);
    const solarKwh = (solarW / 1000) * tickH;
    this.dailySolarKwh += solarKwh;

    // 2. Hysteresis Zone Evaluation (driven by Primary Battery SoC)
    const primaryPctBefore = this.getPrimaryGroupPct(home);
    const zoneStates: Record<string, ZoneOperationalState> = {};

    for (const zone of home.zones) {
      const prev = this.zoneHysteresisStates[zone.id] ?? null;
      const next = computeZoneHysteresisState(zone, primaryPctBefore, prev);
      zoneStates[zone.id] = next;

      if (prev && prev !== next) {
        if (next === 'CUT') {
          this.addNotification({
            type: 'zone_cut',
            title: `Zone Load Shed: ${zone.name}`,
            message: `${zone.name} disconnected at ${primaryPctBefore.toFixed(0)}% SoC (cut-off: ${zone.cutOffPercent}%).`,
          });
        } else if (next === 'WARNING' && prev === 'ON') {
          this.addNotification({
            type: 'zone_warning',
            title: `Pre-Shed Warning: ${zone.name}`,
            message: `${zone.name} within 10% of cut-off (${primaryPctBefore.toFixed(0)}% vs ${zone.cutOffPercent}%).`,
          });
        } else if (next === 'ON' && prev === 'CUT') {
          this.addNotification({
            type: 'zone_restored',
            title: `Zone Restored: ${zone.name}`,
            message: `${zone.name} reconnected — Primary SoC recovered to ${primaryPctBefore.toFixed(0)}% (>= ${zone.restorePercent}%).`,
          });
        }
      }
      this.zoneHysteresisStates[zone.id] = next;
    }

    // 3. Household Active Load (Duty-weighted appliance draw + scenario surge)
    let nominalLoadW = 0;
    let baseActiveLoadW = 0;
    let activeZoneCount = 0;

    const updatedZones = home.zones.map(zone => {
      const state = zoneStates[zone.id] ?? 'ON';
      const isActive = state !== 'CUT';
      if (isActive) activeZoneCount++;

      // Rated instantaneous vs realistic duty-weighted draw
      const zoneRatedW = zone.devices.reduce((s, d) => s + d.watts * d.quantity, 0);
      const zoneDutyW = zone.devices.reduce(
        (s, d) => s + d.watts * d.quantity * Math.min(1, d.hoursPerDay / 24),
        0
      );
      const zoneDailyKwh = zone.devices.reduce(
        (s, d) => s + (d.watts * d.quantity * d.hoursPerDay) / 1000,
        0
      );

      nominalLoadW += zoneRatedW;
      if (isActive) {
        baseActiveLoadW += zoneDutyW;
        for (const dev of zone.devices) {
          const devDutyKw = (dev.watts * dev.quantity * Math.min(1, dev.hoursPerDay / 24)) / 1000;
          this.deviceAccumulatedKwh[dev.id] =
            (this.deviceAccumulatedKwh[dev.id] || 0) + devDutyKw * tickH;
        }
      }

      const zoneAcc = zone.devices.reduce(
        (s, d) => s + (this.deviceAccumulatedKwh[d.id] || 0),
        0
      );

      return {
        ...zone,
        state,
        isActive,
        loadW: isActive ? Math.round(zoneDutyW) : 0,
        dailyKwh: parseFloat(zoneDailyKwh.toFixed(2)),
        accumulatedKwh: parseFloat(zoneAcc.toFixed(3)),
      };
    });

    const surgeAppliedW = activeZoneCount > 1 ? this.applianceSurgeW : 0;
    const totalLoadW = baseActiveLoadW + surgeAppliedW;
    if (totalLoadW > this.peakLoadW) this.peakLoadW = totalLoadW;

    const loadKwh = (totalLoadW / 1000) * tickH;
    this.accumulatedHouseKwh += loadKwh;

    // 4. Dual-Role Smart Battery Bank Energy Transfer + B2 -> B1 Support
    const { primary, buffer } = this.getPackGroups(home);
    const hasDualGroups = primary.length > 0 && buffer.length > 0;

    let b2SupportKwh = 0;
    let gridImportKwh = 0;

    if (tickH > 0) {
      if (hasDualGroups) {
        const primaryPct = this.groupWeightedPct(primary);
        const bufferPct = this.groupWeightedPct(buffer);
        const bufferCap = this.groupCapacity(buffer);

        // B2 -> B1 Support when B2 > B1 + 5%
        const surplusPct = bufferPct - primaryPct;
        b2SupportKwh = surplusPct > 5
          ? Math.min(0.08 * tickH * bufferCap / 100, (surplusPct / 200) * bufferCap)
          : 0;

        // 60% solar -> Primary + B2 support - Load; 40% solar -> Buffer - B2 support
        const primaryLeftover = this.applyDeltaToGroup(
          primary,
          solarKwh * 0.6 + b2SupportKwh - loadKwh,
          home.maxCharge
        );

        let bufferDelta = solarKwh * 0.4 - b2SupportKwh;
        // Overflow solar from primary to buffer, or draw backup from buffer if primary hits 0
        if (primaryLeftover !== 0) {
          bufferDelta += primaryLeftover;
        }
        const finalLeftover = this.applyDeltaToGroup(buffer, bufferDelta, home.maxCharge);

        // If negative energy remains unmet -> STEG grid import
        if (finalLeftover < -1e-6) {
          gridImportKwh = Math.abs(finalLeftover);
        }
      } else {
        const netLeftover = this.applyDeltaToGroup(home.batteries, solarKwh - loadKwh, home.maxCharge);
        if (netLeftover < -1e-6) {
          gridImportKwh = Math.abs(netLeftover);
        }
      }

      this.syncHomeSummaryFromPacks(home);
      this.refreshOffersForHome(home);
    }

    // 5. STEG Grid Import & Solar Offset accounting
    const deficitW = Math.max(0, totalLoadW - solarW);
    const criticallyLow = home.level < 10 || gridImportKwh > 0;
    const gridDrawW = criticallyLow ? deficitW : 0;

    if (tickH > 0) {
      const tickGridKwh = gridImportKwh > 0 ? gridImportKwh : (gridDrawW / 1000) * tickH;
      this.monthlyGridImportKwh += tickGridKwh;
      const tickSolarUsedKwh = Math.max(0, loadKwh - tickGridKwh);
      this.monthlySolarOffsetKwh += tickSolarUsedKwh;
    }

    // 6. Compute Per-Pack Telemetry (Voltage, Current, Temp, Runtime, Status)
    const primaryPct = this.getPrimaryGroupPct(home);
    const bufferPct = this.getBufferGroupPct(home);
    const netPowerW = solarW - totalLoadW;
    const b2SupportKw = tickH > 0 ? b2SupportKwh / tickH : 0;

    const packsTelemetry: BatteryPack[] = home.batteries.map(pack => {
      const isPrimary = pack.role === 'primary' || !hasDualGroups;
      const voltageV = parseFloat((44 + (pack.level / 100) * 12).toFixed(1));
      const packShareW = isPrimary
        ? (solarW * 0.6 + b2SupportKw * 1000 - totalLoadW)
        : (solarW * 0.4 - b2SupportKw * 1000);
      const currentA = parseFloat((packShareW / config.nominalVoltage).toFixed(1));
      const tempC = parseFloat(((isPrimary ? 25 : 23) + pack.level / 22).toFixed(1));
      const effectiveDrainW = isPrimary ? Math.max(0, totalLoadW - solarW) : totalLoadW / 2;
      const rt = estimateRuntime(pack.level, pack.capacity, effectiveDrainW);
      const status: BatteryPack['status'] =
        packShareW > 30 && pack.level < home.maxCharge
          ? 'CHARGING'
          : !isPrimary && b2SupportKw > 0.02
            ? 'BALANCING'
            : packShareW < -30 && pack.level > 0
              ? 'DISCHARGING'
              : 'STANDBY';

      return {
        ...pack,
        voltageV,
        currentA,
        tempC,
        runtimeMinutes: isFinite(rt) ? Math.round(rt) : 9999,
        status,
      };
    });

    const totalRt = estimateRuntime(home.level, home.capacity, Math.max(0, totalLoadW - solarW));
    const avgVoltageV = packsTelemetry.length > 0
      ? parseFloat((packsTelemetry.reduce((s, p) => s + (p.voltageV || 48), 0) / packsTelemetry.length).toFixed(1))
      : 48;
    const totalCurrentA = parseFloat(packsTelemetry.reduce((s, p) => s + (p.currentA || 0), 0).toFixed(1));
    const avgTempC = packsTelemetry.length > 0
      ? parseFloat((packsTelemetry.reduce((s, p) => s + (p.tempC || 25), 0) / packsTelemetry.length).toFixed(1))
      : 25;

    // 7. Auto-generate simulated P2P buyer request periodically when surplus exists
    const now = Date.now();
    const openCount = store.requests.filter(r => r.status === 'open').length;
    if (
      advanceClock &&
      now - this.lastP2PRequestAt > 45_000 &&
      openCount < 4 &&
      home.level > home.reserve + 8
    ) {
      this.lastP2PRequestAt = now;
      this.generateBuyerRequest(home);
    }

    // Persist store periodically (every 10 seconds)
    if (now - this.lastPersistAt > 10_000) {
      this.lastPersistAt = now;
      this.repo.save(store);
    }

    // 8. Build Simulated Timestamp & Telemetry Payload
    const simDate = new Date();
    simDate.setHours(0, 0, 0, 0);
    const simulatedTimeMs = simDate.getTime() + (this.simDay - 1) * 86_400_000 + this.simHour * 3_600_000;

    const peakSolarW = Math.max(1, home.solarKwp * 1000);
    const availableToSellKwh = calculateAvailableSurplusKwh(home);
    const p2pAlert = checkP2PTrigger(bufferPct, config.p2pSellThresholdPct) ||
      (home.level >= Math.min(90, home.maxCharge - 2) && availableToSellKwh >= 1.5);

    const telemetry: GridTelemetry = {
      timestamp: new Date().toISOString(),
      homeId: home.id,
      homeName: home.name,
      isRunning: this.isRunning,
      simSpeed: this.simSpeed,
      simDay: this.simDay,
      simHour: parseFloat(this.simHour.toFixed(2)),
      simulatedTimeMs,
      solar: {
        generationW: Math.round(solarW),
        dailyKwh: parseFloat(this.dailySolarKwh.toFixed(2)),
        irradiance: Math.min(1200, Math.round((solarW / peakSolarW) * 1000)),
        weatherFactor: this.weatherFactor,
        capacityUtilPct: parseFloat(Math.min(100, (solarW / peakSolarW) * 100).toFixed(1)),
      },
      batteryBank: {
        totalCapacityKwh: home.capacity,
        chargePct: parseFloat(home.level.toFixed(1)),
        storedKwh: parseFloat(((home.capacity * home.level) / 100).toFixed(2)),
        reserveKwh: parseFloat(((home.capacity * home.reserve) / 100).toFixed(2)),
        maxChargeKwh: parseFloat(((home.capacity * home.maxCharge) / 100).toFixed(2)),
        availableToSellKwh,
        primaryPct: parseFloat(primaryPct.toFixed(1)),
        bufferPct: parseFloat(bufferPct.toFixed(1)),
        b2SupportKw: parseFloat(b2SupportKw.toFixed(3)),
        avgVoltageV,
        totalCurrentA,
        avgTempC,
        runtimeMinutes: isFinite(totalRt) ? Math.round(totalRt) : 9999,
        packs: packsTelemetry,
      },
      totalLoadW: Math.round(totalLoadW),
      nominalLoadW: Math.round(nominalLoadW),
      applianceSurgeW: Math.round(surgeAppliedW),
      peakLoadW: Math.round(this.peakLoadW),
      netPowerW: Math.round(netPowerW),
      gridDrawW: Math.round(gridDrawW),
      monthlyGridImportKwh: parseFloat(this.monthlyGridImportKwh.toFixed(2)),
      monthlySolarOffsetKwh: parseFloat(this.monthlySolarOffsetKwh.toFixed(2)),
      accumulatedHouseKwh: parseFloat(this.accumulatedHouseKwh.toFixed(2)),
      deviceAccumulatedKwh: { ...this.deviceAccumulatedKwh },
      zones: updatedZones,
      loadShedding: summarizeLoadShedding(home.zones, zoneStates),
      p2pAlert,
      walletBalance: home.walletBalance,
    };

    this.emit('telemetry', telemetry);
    return telemetry;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  public start(): void {
    this.tick(false);
    this.timer = setInterval(() => {
      if (this.isRunning) {
        this.tick(true);
      }
    }, config.tickIntervalMs);
    console.log(
      `⚡ Unified Simulator active — tick every ${config.tickIntervalMs / 1000}s`
    );
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.repo.save();
  }

  // ── P2P Operations ─────────────────────────────────────────────────────────

  public generateBuyerRequest(targetHome?: Home): P2PRequest | null {
    const home = targetHome || this.repo.getActiveHome();
    const availableKwh = calculateAvailableSurplusKwh(home);
    if (availableKwh < 0.5) return null;

    const maxReq = Math.min(4.0, availableKwh);
    const kwh = Math.min(availableKwh, parseFloat((0.5 + Math.random() * (maxReq - 0.5)).toFixed(1)));
    const pricePerKwh = parseFloat((home.sellPrice * (0.95 + Math.random() * 0.25)).toFixed(2));
    const price = parseFloat((kwh * pricePerKwh).toFixed(2));

    const req: P2PRequest = {
      id: `req-${Date.now()}`,
      buyerAlias: `Microgrid Peer #${Math.floor(100 + Math.random() * 900)}`,
      kwh,
      percentOfCapacity: home.capacity > 0 ? Math.round((kwh / home.capacity) * 100) : 0,
      price,
      pricePerKwh,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    const store = this.repo.getStore();
    store.requests.unshift(req);
    this.addNotification({
      type: 'trade_request',
      title: 'Incoming P2P Buyer Bid',
      message: `${req.buyerAlias} requests ${req.kwh} kWh for ${req.price.toFixed(2)} ${home.currency}.`,
      data: req,
    });
    this.repo.save(store);
    this.emit('store_sync', store);
    return req;
  }

  public deductEnergyFromHome(home: Home, kwhToSell: number): { ok: boolean; error?: string } {
    const available = calculateAvailableSurplusKwh(home);
    if (kwhToSell <= 0) return { ok: false, error: 'Sale volume must be positive' };
    if (kwhToSell > available + 0.05) {
      return {
        ok: false,
        error: `Exceeds sellable surplus above ${home.reserve}% reserve (${available.toFixed(2)} kWh max)`,
      };
    }

    const { primary, buffer } = this.getPackGroups(home);
    let remaining = -kwhToSell;
    if (buffer.length > 0) {
      remaining = this.applyDeltaToGroup(buffer, remaining, home.maxCharge);
    }
    if (remaining < -1e-5 && primary.length > 0) {
      this.applyDeltaToGroup(primary, remaining, home.maxCharge);
    }

    this.syncHomeSummaryFromPacks(home);
    this.refreshOffersForHome(home);
    return { ok: true };
  }

  // ── Interactive Debug / Scenario Controls ──────────────────────────────────

  public setRunning(running: boolean): void {
    this.isRunning = running;
    this.tick(false);
  }

  public setSimSpeed(speed: number): void {
    this.simSpeed = Math.max(1, Math.min(240, speed));
    this.tick(false);
  }

  public setSimHour(hour: number): void {
    this.simHour = Math.max(0, Math.min(24, hour));
    this.tick(false);
  }

  public setWeather(factor: number): void {
    this.weatherFactor = Math.max(0, Math.min(1.5, factor));
    this.tick(false);
  }

  public setApplianceSurge(watts: number): void {
    this.applianceSurgeW = Math.max(0, watts);
    this.tick(false);
  }

  public setBatteryCharge(pct: number, role?: 'primary' | 'buffer' | 'all'): void {
    const home = this.repo.getActiveHome();
    const clamped = Math.min(home.maxCharge, Math.max(0, pct));
    const { primary, buffer } = this.getPackGroups(home);

    if (role === 'primary') {
      primary.forEach(p => { p.level = clamped; });
    } else if (role === 'buffer') {
      if (buffer.length > 0) {
        buffer.forEach(p => { p.level = clamped; });
      } else {
        home.batteries.forEach(p => { p.level = clamped; });
      }
    } else {
      home.batteries.forEach(p => { p.level = clamped; });
    }

    this.syncHomeSummaryFromPacks(home);
    this.refreshOffersForHome(home);
    this.repo.save();
    this.emit('store_sync', this.repo.getStore());
    this.tick(false);
  }

  public resetPeak(): void {
    this.peakLoadW = 0;
    this.tick(false);
  }

  public resetDailyKwh(): void {
    this.dailySolarKwh = 0;
    this.tick(false);
  }

  public switchActiveHome(homeId: string): boolean {
    const home = this.repo.setActiveHomeId(homeId);
    if (!home) return false;
    this.peakLoadW = 0;
    this.initAccumulatorsForActiveHome();
    this.emit('store_sync', this.repo.getStore());
    this.tick(false);
    return true;
  }

  public updateHomeNormalized(homeId: string, patch: Partial<Home>): Home | null {
    const store = this.repo.getStore();
    const idx = store.homes.findIndex(h => h.id === homeId);
    if (idx === -1) return null;
    store.homes[idx] = normalizeHome({ ...store.homes[idx], ...patch, id: homeId });
    this.refreshOffersForHome(store.homes[idx]);
    this.repo.save(store);
    this.initAccumulatorsForActiveHome();
    this.emit('store_sync', store);
    this.tick(false);
    return store.homes[idx];
  }
}
