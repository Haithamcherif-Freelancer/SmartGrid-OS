import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { StoreRepository, normalizeHome } from '../data/storeRepository';
import { EnergySimulator } from '../simulator/energySimulator';
import { calculateSTEGBill, calculateSTEGNetSummary } from '../services/billing';
import { calculateEarnings } from '../services/p2pTrading';
import { BatteryPack, BatteryRole, Device, Home, TradeRecord, Zone } from '../types';

function asFiniteNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function asNonEmptyString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function isValidRole(val: unknown): val is BatteryRole {
  return val === 'primary' || val === 'buffer' || val === 'expansion';
}

export function createApiRouter(repo: StoreRepository, simulator: EnergySimulator): Router {
  const router = Router();

  const emitSync = () => {
    simulator.emit('store_sync', repo.getStore());
    simulator.tick(false);
  };

  // ── Health ─────────────────────────────────────────────────────────────────
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  });

  // ── Store Snapshot ─────────────────────────────────────────────────────────
  router.get('/store', (_req: Request, res: Response) => {
    res.json(repo.getStore());
  });

  // ── Properties / Homes ─────────────────────────────────────────────────────
  router.get('/homes', (_req: Request, res: Response) => {
    res.json(repo.getStore().homes);
  });

  router.post('/homes/active', (req: Request, res: Response) => {
    const { homeId } = req.body as { homeId?: string };
    if (!homeId || !simulator.switchActiveHome(homeId)) {
      return res.status(404).json({ error: 'Property not found' });
    }
    res.json({ activeHomeId: homeId, store: repo.getStore() });
  });

  router.post('/homes', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const capacity = Math.max(2, Number(body.capacity) || 15);
    const level = Math.min(90, Math.max(0, Number(body.level) || 75));
    const ts = Date.now();

    const newHome = normalizeHome({
      id: `home-${ts}`,
      name: String(body.name || `Smart Property ${repo.getStore().homes.length + 1}`),
      capacity,
      level,
      maxCharge: Number(body.maxCharge) || 95,
      reserve: Number(body.reserve) || 30,
      sellPrice: Number(body.sellPrice) || 0.45,
      gridPrice: Number(body.gridPrice) || 0.28,
      currency: String(body.currency || 'TND'),
      solarKwp: Number(body.solarKwp) || 6.5,
      sunHours: Number(body.sunHours) || 5.8,
      walletBalance: 0,
      batteries: [
        {
          id: `bat-${ts}-1`,
          name: 'B1 — Primary LFP Pack',
          role: 'primary',
          capacity: parseFloat((capacity * 0.5).toFixed(1)),
          level,
          chemistry: 'LFP (Lithium Iron Phosphate)',
          installDate: new Date().toISOString().split('T')[0],
          lifespanYears: 10,
          description: '10-Year rated design life (~4,000 cycles at 80% DoD). Primary zone feed.',
          healthSoH: 100,
          cyclesCount: 0,
        },
        {
          id: `bat-${ts}-2`,
          name: 'B2 — Buffer & P2P Pack',
          role: 'buffer',
          capacity: parseFloat((capacity * 0.5).toFixed(1)),
          level,
          chemistry: 'LFP (Lithium Iron Phosphate)',
          installDate: new Date().toISOString().split('T')[0],
          lifespanYears: 10,
          description: '10-Year rated expansion buffer supporting B1 & P2P trading.',
          healthSoH: 100,
          cyclesCount: 0,
        },
      ],
      zones: [
        {
          id: `z-${ts}-1`,
          name: 'Vital Hub & Security',
          priority: 1,
          cutOffPercent: 0,
          restorePercent: 0,
          color: '#10b981',
          x: 40,
          y: 40,
          width: 330,
          height: 220,
          devices: [
            { id: `d-${ts}-1`, name: 'Router & Gateway', watts: 40, quantity: 1, hoursPerDay: 24 },
          ],
        },
        {
          id: `z-${ts}-2`,
          name: 'Living Space & Kitchen',
          priority: 2,
          cutOffPercent: 35,
          restorePercent: 45,
          color: '#06b6d4',
          x: 400,
          y: 40,
          width: 330,
          height: 220,
          devices: [
            { id: `d-${ts}-2`, name: 'Refrigerator A++', watts: 180, quantity: 1, hoursPerDay: 14 },
          ],
        },
      ],
    });

    const store = repo.getStore();
    store.homes.push(newHome);
    simulator.switchActiveHome(newHome.id);
    res.status(201).json(newHome);
  });

  router.put('/homes/:id', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: Partial<Home> = {};
    const name = asNonEmptyString(body.name);
    if (name) patch.name = name;
    const currency = asNonEmptyString(body.currency);
    if (currency) patch.currency = currency;

    const maxCharge = asFiniteNumber(body.maxCharge);
    if (maxCharge !== null) patch.maxCharge = clamp(maxCharge, 50, 100);
    const reserve = asFiniteNumber(body.reserve);
    if (reserve !== null) patch.reserve = clamp(reserve, 0, 80);
    const sellPrice = asFiniteNumber(body.sellPrice);
    if (sellPrice !== null) patch.sellPrice = Math.max(0.01, sellPrice);
    const gridPrice = asFiniteNumber(body.gridPrice);
    if (gridPrice !== null) patch.gridPrice = Math.max(0.01, gridPrice);
    const solarKwp = asFiniteNumber(body.solarKwp);
    if (solarKwp !== null) patch.solarKwp = clamp(solarKwp, 0, 200);
    const sunHours = asFiniteNumber(body.sunHours);
    if (sunHours !== null) patch.sunHours = clamp(sunHours, 0, 16);

    const updated = simulator.updateHomeNormalized(req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'Property not found' });
    res.json(updated);
  });

  router.delete('/homes/:id', (req: Request, res: Response) => {
    const store = repo.getStore();
    if (store.homes.length <= 1) {
      return res.status(400).json({ error: 'Cannot delete the only property' });
    }
    store.homes = store.homes.filter(h => h.id !== req.params.id);
    if (store.activeHomeId === req.params.id) {
      store.activeHomeId = store.homes[0].id;
    }
    repo.save(store);
    simulator.initAccumulatorsForActiveHome();
    emitSync();
    res.json({ success: true, activeHomeId: store.activeHomeId });
  });

  // ── Modular Battery Bank ───────────────────────────────────────────────────
  router.post('/homes/:id/batteries', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const body = req.body as Partial<BatteryPack>;
    const newBat: BatteryPack = {
      id: `bat-${Date.now()}`,
      name: (body.name || `Storage Pack #${home.batteries.length + 1}`).trim(),
      role: body.role || (home.batteries.length === 0 ? 'primary' : 'buffer'),
      capacity: Math.max(0.5, Number(body.capacity) || 5.0),
      level: home.level,
      chemistry: body.chemistry || 'LFP (Lithium Iron Phosphate)',
      installDate: body.installDate || new Date().toISOString().split('T')[0],
      lifespanYears: Number(body.lifespanYears) || 10,
      description:
        (body.description || '10-Year rated design life (~4,000 cycles at 80% DoD) with automated BMS.').trim(),
      healthSoH: 100,
      cyclesCount: 0,
    };

    home.batteries.push(newBat);
    const updated = simulator.updateHomeNormalized(home.id, { batteries: home.batteries });
    simulator.addNotification({
      type: 'battery_added',
      title: 'Battery Pack Installed',
      message: `Added ${newBat.name} (+${newBat.capacity} kWh). Total bank: ${updated?.capacity} kWh.`,
    });
    repo.save(store);
    res.status(201).json(updated);
  });

  router.put('/homes/:id/batteries/:batteryId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const bat = home.batteries.find(b => b.id === req.params.batteryId);
    if (!bat) return res.status(404).json({ error: 'Battery pack not found' });

    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = asNonEmptyString(body.name);
    if (name) bat.name = name;
    if (isValidRole(body.role)) bat.role = body.role;
    const capacity = asFiniteNumber(body.capacity);
    if (capacity !== null) bat.capacity = clamp(capacity, 0.5, 500);
    const level = asFiniteNumber(body.level);
    if (level !== null) bat.level = clamp(level, 0, home.maxCharge);
    const chemistry = asNonEmptyString(body.chemistry);
    if (chemistry) bat.chemistry = chemistry;
    const installDate = asNonEmptyString(body.installDate);
    if (installDate) bat.installDate = installDate;
    const lifespanYears = asFiniteNumber(body.lifespanYears);
    if (lifespanYears !== null) bat.lifespanYears = clamp(lifespanYears, 1, 30);
    if (typeof body.description === 'string') bat.description = body.description.trim();
    const healthSoH = asFiniteNumber(body.healthSoH);
    if (healthSoH !== null) bat.healthSoH = clamp(healthSoH, 10, 100);

    const updated = simulator.updateHomeNormalized(home.id, { batteries: home.batteries });
    res.json(updated);
  });

  router.delete('/homes/:id/batteries/:batteryId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const target = home.batteries.find(b => b.id === req.params.batteryId);
    if (!target) return res.status(404).json({ error: 'Battery pack not found' });

    home.batteries = home.batteries.filter(b => b.id !== req.params.batteryId);
    const updated = simulator.updateHomeNormalized(home.id, { batteries: home.batteries });
    simulator.addNotification({
      type: 'battery_removed',
      title: 'Battery Pack Decommissioned',
      message: `Removed ${target.name} (${target.capacity} kWh). Total bank: ${updated?.capacity} kWh.`,
    });
    repo.save(store);
    res.json(updated);
  });

  // ── Zones & Devices ────────────────────────────────────────────────────────
  router.post('/homes/:id/zones', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const body = req.body as Partial<Zone>;
    const priority = Math.max(2, Number(body.priority) || home.zones.length + 1);
    const cutOffPercent = Math.min(90, Math.max(5, Number(body.cutOffPercent) || 35));
    const restorePercent = Math.min(95, Math.max(cutOffPercent + 1, Number(body.restorePercent) || cutOffPercent + 10));

    const newZone: Zone = {
      id: `zone-${Date.now()}`,
      name: (body.name || `Zone ${priority}`).trim(),
      priority,
      cutOffPercent,
      restorePercent,
      color: body.color || '#06b6d4',
      x: body.x ?? 40 + (home.zones.length % 2) * 360,
      y: body.y ?? 40 + Math.floor(home.zones.length / 2) * 260,
      width: body.width ?? 330,
      height: body.height ?? 230,
      devices: [],
    };
    home.zones.push(newZone);
    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.status(201).json(updated);
  });

  router.put('/homes/:id/zones/:zoneId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const zone = home.zones.find(z => z.id === req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });

    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = asNonEmptyString(body.name);
    if (name) zone.name = name;
    const priority = asFiniteNumber(body.priority);
    if (priority !== null && zone.priority !== 1) zone.priority = clamp(Math.round(priority), 2, 10);
    const cutOff = asFiniteNumber(body.cutOffPercent);
    if (cutOff !== null && zone.priority !== 1) zone.cutOffPercent = clamp(cutOff, 5, 90);
    const restore = asFiniteNumber(body.restorePercent);
    if (restore !== null && zone.priority !== 1) {
      zone.restorePercent = clamp(restore, zone.cutOffPercent + 1, 95);
    }
    const color = asNonEmptyString(body.color);
    if (color) zone.color = color;
    const x = asFiniteNumber(body.x);
    if (x !== null) zone.x = Math.max(0, x);
    const y = asFiniteNumber(body.y);
    if (y !== null) zone.y = Math.max(0, y);
    const width = asFiniteNumber(body.width);
    if (width !== null) zone.width = clamp(width, 80, 2000);
    const height = asFiniteNumber(body.height);
    if (height !== null) zone.height = clamp(height, 80, 2000);

    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.json(updated);
  });

  router.delete('/homes/:id/zones/:zoneId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });

    const zone = home.zones.find(z => z.id === req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });
    if (zone.priority === 1) return res.status(400).json({ error: 'Vital Priority 1 zone cannot be deleted' });

    home.zones = home.zones.filter(z => z.id !== req.params.zoneId);
    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.json(updated);
  });

  router.post('/homes/:id/zones/:zoneId/devices', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });
    const zone = home.zones.find(z => z.id === req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });

    const body = req.body as Partial<Device>;
    const dev: Device = {
      id: `dev-${Date.now()}`,
      name: (body.name || 'Appliance').trim(),
      watts: Math.max(1, Number(body.watts) || 100),
      quantity: Math.max(1, Number(body.quantity) || 1),
      hoursPerDay: Math.min(24, Math.max(0.1, Number(body.hoursPerDay) || 4)),
    };
    zone.devices.push(dev);
    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.status(201).json(updated);
  });

  router.put('/homes/:id/zones/:zoneId/devices/:deviceId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });
    const zone = home.zones.find(z => z.id === req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });
    const dev = zone.devices.find(d => d.id === req.params.deviceId);
    if (!dev) return res.status(404).json({ error: 'Device not found' });

    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = asNonEmptyString(body.name);
    if (name) dev.name = name;
    const watts = asFiniteNumber(body.watts);
    if (watts !== null) dev.watts = clamp(watts, 1, 50000);
    const quantity = asFiniteNumber(body.quantity);
    if (quantity !== null) dev.quantity = clamp(Math.round(quantity), 1, 100);
    const hoursPerDay = asFiniteNumber(body.hoursPerDay);
    if (hoursPerDay !== null) dev.hoursPerDay = clamp(hoursPerDay, 0.1, 24);

    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.json(updated);
  });

  router.delete('/homes/:id/zones/:zoneId/devices/:deviceId', (req: Request, res: Response) => {
    const store = repo.getStore();
    const home = store.homes.find(h => h.id === req.params.id);
    if (!home) return res.status(404).json({ error: 'Property not found' });
    const zone = home.zones.find(z => z.id === req.params.zoneId);
    if (!zone) return res.status(404).json({ error: 'Zone not found' });

    zone.devices = zone.devices.filter(d => d.id !== req.params.deviceId);
    const updated = simulator.updateHomeNormalized(home.id, { zones: home.zones });
    res.json(updated);
  });

  // ── STEG Progressive Billing Simulator ─────────────────────────────────────
  router.post('/billing/simulate', (req: Request, res: Response) => {
    const { kwh, solarOffsetKwh, p2pRevenueTnd } = req.body as {
      kwh: unknown;
      solarOffsetKwh?: unknown;
      p2pRevenueTnd?: unknown;
    };
    const num = parseFloat(String(kwh));
    if (isNaN(num) || num < 0) {
      return res.status(400).json({ error: 'kwh must be a non-negative number' });
    }
    const bill = calculateSTEGBill(num);
    if (solarOffsetKwh !== undefined || p2pRevenueTnd !== undefined) {
      const summary = calculateSTEGNetSummary(
        num,
        parseFloat(String(solarOffsetKwh || 0)) || 0,
        parseFloat(String(p2pRevenueTnd || 0)) || 0
      );
      return res.json({ ...bill, summary });
    }
    res.json(bill);
  });

  // ── P2P Energy Trading (Direct Injection + Neighbor Marketplace) ───────────
  router.post('/p2p/sell', (req: Request, res: Response) => {
    const { kwhToSell, homeId } = req.body as { kwhToSell: unknown; homeId?: string };
    const kwh = parseFloat(String(kwhToSell));
    if (isNaN(kwh) || kwh <= 0) {
      return res.status(400).json({ error: 'kwhToSell must be a positive number' });
    }

    const store = repo.getStore();
    const home = (homeId && store.homes.find(h => h.id === homeId)) || repo.getActiveHome();
    const deduction = simulator.deductEnergyFromHome(home, kwh);
    if (!deduction.ok) {
      return res.status(400).json({ error: deduction.error });
    }

    const rate = home.sellPrice || config.p2pRatePerKwh;
    const earnings = calculateEarnings(kwh, rate);
    home.walletBalance = parseFloat((home.walletBalance + earnings.totalTND).toFixed(2));

    const trade: TradeRecord = {
      id: `trade-${crypto.randomUUID().slice(0, 8)}`,
      sellerHomeId: home.id,
      buyerAlias: 'STEG / Microgrid Grid Injection',
      kwh: earnings.kwhToSell,
      ratePerKwh: earnings.ratePerKwh,
      amount: earnings.totalTND,
      type: 'grid_injection',
      status: 'confirmed',
      timestamp: new Date().toISOString(),
    };

    store.trades.unshift(trade);
    simulator.addNotification({
      type: 'trade_accepted',
      title: 'Grid Injection Settled',
      message: `Sold ${trade.kwh} kWh to grid for +${trade.amount.toFixed(2)} ${home.currency}.`,
    });
    repo.save(store);
    emitSync();
    res.status(201).json({ trade, home });
  });

  router.post('/p2p/requests/simulate', (_req: Request, res: Response) => {
    const reqCreated = simulator.generateBuyerRequest();
    if (!reqCreated) {
      return res.status(400).json({ error: 'Not enough surplus battery above reserve to generate a buyer bid' });
    }
    res.status(201).json(reqCreated);
  });

  router.post('/p2p/requests/:id/respond', (req: Request, res: Response) => {
    const { action, sellerHomeId } = req.body as { action: 'accept' | 'decline'; sellerHomeId?: string };
    const store = repo.getStore();
    const request = store.requests.find(r => r.id === req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'open') return res.status(400).json({ error: `Request already ${request.status}` });

    if (action === 'decline') {
      request.status = 'declined';
      repo.save(store);
      emitSync();
      return res.json({ request, status: 'declined' });
    }

    if (action === 'accept') {
      const home = (sellerHomeId && store.homes.find(h => h.id === sellerHomeId)) || repo.getActiveHome();
      const deduction = simulator.deductEnergyFromHome(home, request.kwh);
      if (!deduction.ok) {
        return res.status(400).json({ error: deduction.error });
      }

      home.walletBalance = parseFloat((home.walletBalance + request.price).toFixed(2));
      request.status = 'accepted';

      const trade: TradeRecord = {
        id: `trade-${crypto.randomUUID().slice(0, 8)}`,
        requestId: request.id,
        sellerHomeId: home.id,
        buyerAlias: request.buyerAlias,
        kwh: request.kwh,
        ratePerKwh: request.pricePerKwh,
        amount: request.price,
        type: 'p2p_bid',
        status: 'confirmed',
        timestamp: new Date().toISOString(),
      };
      store.trades.unshift(trade);
      simulator.addNotification({
        type: 'trade_accepted',
        title: 'P2P Trade Settled',
        message: `Sold ${request.kwh} kWh to ${request.buyerAlias} for +${request.price.toFixed(2)} ${home.currency}.`,
      });
      repo.save(store);
      emitSync();
      return res.json({ request, trade, home });
    }

    res.status(400).json({ error: 'Invalid action (must be accept or decline)' });
  });

  // ── Notifications ──────────────────────────────────────────────────────────
  router.post('/notifications/read-all', (_req: Request, res: Response) => {
    const store = repo.getStore();
    store.notifications.forEach(n => { n.read = true; });
    repo.save(store);
    emitSync();
    res.json({ success: true });
  });

  router.delete('/notifications', (_req: Request, res: Response) => {
    const store = repo.getStore();
    store.notifications = [];
    repo.save(store);
    emitSync();
    res.json({ success: true });
  });

  // ── Simulator Controls (HTTP fallback) ─────────────────────────────────────
  router.post('/sim/control', (req: Request, res: Response) => {
    const { type, value, role } = req.body as { type: string; value?: unknown; role?: 'primary' | 'buffer' | 'all' };
    switch (type) {
      case 'set_running':
        simulator.setRunning(Boolean(value));
        break;
      case 'set_speed':
        simulator.setSimSpeed(Number(value));
        break;
      case 'set_hour':
        simulator.setSimHour(Number(value));
        break;
      case 'set_weather':
        simulator.setWeather(Number(value));
        break;
      case 'set_surge':
        simulator.setApplianceSurge(Number(value));
        break;
      case 'set_battery':
        simulator.setBatteryCharge(Number(value), role);
        break;
      case 'reset_peak':
        simulator.resetPeak();
        break;
      case 'reset_daily':
        simulator.resetDailyKwh();
        break;
      default:
        return res.status(400).json({ error: `Unknown control type: ${type}` });
    }
    res.json({ success: true });
  });

  return router;
}
