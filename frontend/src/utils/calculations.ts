import type {
  CalculationsSummary,
  DeviceBreakdown,
  GridTelemetry,
  Home,
  ZoneOperationalState,
  ZoneSummary,
} from '../types';

/**
 * Compute per-zone and whole-home energy/cost calculations matching haitham's model,
 * enriched with real-time states & accumulators from backend GridTelemetry.
 */
export function computeCalculations(
  home: Home | undefined,
  telemetry: GridTelemetry | null,
  periodDays = 1,
  isLiveMode = false
): CalculationsSummary {
  if (!home) {
    return {
      periodDays,
      isLiveMode,
      currency: 'TND',
      gridPrice: 0.28,
      sellPrice: 0.45,
      capacity: 0,
      currentLevel: 0,
      currentKwhInBattery: 0,
      reservePercent: 30,
      reserveKwh: 0,
      maxChargePercent: 95,
      availableSellKwh: 0,
      potentialRevenue: 0,
      walletBalance: 0,
      totalNominalWatts: 0,
      totalActiveWatts: 0,
      activeLoadKw: 0,
      totalDailyKwh: 0,
      totalPeriodKwh: 0,
      totalPeriodCost: 0,
      zonesSummary: [],
    };
  }

  const isSameHome = telemetry?.homeId === home.id;
  const currentLevel = isSameHome
    ? (telemetry?.batteryBank?.chargePct ?? home.level)
    : home.level;
  const capacity = home.capacity || 0;
  const reserve = home.reserve ?? 30;
  const maxCharge = home.maxCharge ?? 95;
  const gridPrice = home.gridPrice || 0.28;
  const sellPrice = home.sellPrice || 0.45;

  const currentKwhInBattery = (capacity * currentLevel) / 100;
  const reserveKwh = (capacity * reserve) / 100;
  const availableSellKwh = Math.max(0, ((currentLevel - reserve) / 100) * capacity);
  const potentialRevenue = availableSellKwh * sellPrice;

  let totalNominalWatts = 0;
  let totalActiveWatts = 0;
  let totalDailyKwh = 0;
  let totalPeriodKwh = 0;
  let totalPeriodCost = 0;

  const zonesSummary: ZoneSummary[] = (home.zones || []).map(zone => {
    const liveZone = isSameHome ? telemetry?.zones?.find(z => z.id === zone.id) : undefined;
    let state: ZoneOperationalState = liveZone?.state ?? zone.state ?? 'ON';
    if (!liveZone && zone.priority > 1) {
      const controlPct = isSameHome
        ? (telemetry?.batteryBank?.primaryPct ?? currentLevel)
        : currentLevel;
      if (controlPct <= zone.cutOffPercent) state = 'CUT';
      else if (controlPct <= zone.cutOffPercent + 10) state = 'WARNING';
      else state = 'ON';
    }
    const isCut = state === 'CUT';

    let zoneWatts = 0;
    let zoneDailyKwh = 0;
    let zonePeriodKwh = 0;

    const devicesBreakdown: DeviceBreakdown[] = (zone.devices || []).map(device => {
      const devWatts = device.watts * device.quantity;
      const devDailyKwh = (devWatts * device.hoursPerDay) / 1000;
      const accKwh = isSameHome ? telemetry?.deviceAccumulatedKwh?.[device.id] : undefined;

      const devPeriodKwh = isLiveMode
        ? (accKwh !== undefined ? accKwh : devDailyKwh * 0.4)
        : devDailyKwh * periodDays;

      const devPeriodCost = devPeriodKwh * gridPrice;

      zoneWatts += devWatts;
      zoneDailyKwh += devDailyKwh;
      zonePeriodKwh += devPeriodKwh;

      return {
        ...device,
        totalWatts: devWatts,
        dailyKwh: devDailyKwh,
        periodKwh: devPeriodKwh,
        periodCost: devPeriodCost,
      };
    });

    const zonePeriodCost = zonePeriodKwh * gridPrice;

    totalNominalWatts += zoneWatts;
    if (!isCut) {
      totalActiveWatts += zoneWatts;
      totalDailyKwh += zoneDailyKwh;
      totalPeriodKwh += zonePeriodKwh;
      totalPeriodCost += zonePeriodCost;
    }

    return {
      ...zone,
      state,
      isCut,
      totalWatts: zoneWatts,
      totalKw: zoneWatts / 1000,
      dailyKwh: zoneDailyKwh,
      periodKwh: zonePeriodKwh,
      periodCost: zonePeriodCost,
      consumptionShare: 0,
      devicesBreakdown,
    };
  });

  const zonesWithShares = zonesSummary.map(z => ({
    ...z,
    consumptionShare: totalPeriodKwh > 0 ? (z.periodKwh / totalPeriodKwh) * 100 : 0,
  }));

  return {
    periodDays,
    isLiveMode,
    currency: home.currency || 'TND',
    gridPrice,
    sellPrice,
    capacity,
    currentLevel,
    currentKwhInBattery,
    reservePercent: reserve,
    reserveKwh,
    maxChargePercent: maxCharge,
    availableSellKwh,
    potentialRevenue,
    walletBalance: home.walletBalance || 0,
    totalNominalWatts,
    totalActiveWatts,
    activeLoadKw: totalActiveWatts / 1000,
    totalDailyKwh,
    totalPeriodKwh,
    totalPeriodCost,
    zonesSummary: zonesWithShares,
  };
}
