import { STEGCalculationResult, TrancheDetail } from '../types';

/**
 * Official Tunisian STEG progressive residential tariff tranches (millimes / kWh).
 */
export const STEG_TRANCHES: { label: string; range: string; min: number; max: number; rate: number }[] = [
  { label: 'Tranche 1',  range: '0 – 50 kWh',    min: 0,   max: 50,       rate: 62  },
  { label: 'Tranche 2',  range: '51 – 100 kWh',  min: 50,  max: 100,      rate: 96  },
  { label: 'Tranche 3a', range: '101 – 200 kWh', min: 100, max: 200,      rate: 176 },
  { label: 'Tranche 3b', range: '201 – 300 kWh', min: 200, max: 300,      rate: 218 },
  { label: 'Tranche 3c', range: '301 – 500 kWh', min: 300, max: 500,      rate: 341 },
  { label: 'Tranche 3d', range: '> 500 kWh',     min: 500, max: Infinity, rate: 419 },
];

/**
 * Calculate the STEG monthly electricity bill using Tunisia's progressive tariff tranches.
 */
export function calculateSTEGBill(totalKwh: number): STEGCalculationResult {
  const safeKwh = Number.isFinite(totalKwh) && totalKwh > 0 ? totalKwh : 0;

  let remaining = safeKwh;
  let prevMax = 0;
  const tranches: TrancheDetail[] = [];

  for (const t of STEG_TRANCHES) {
    if (remaining <= 0) break;

    const bandSize = t.max === Infinity ? remaining : t.max - prevMax;
    const used = Math.min(remaining, bandSize);
    const cost = used * t.rate;

    tranches.push({
      label: `${t.label} (${t.range})`,
      range: t.range,
      kwh: parseFloat(used.toFixed(3)),
      rate: t.rate,
      cost: parseFloat(cost.toFixed(2)),
    });

    remaining -= used;
    prevMax = t.max === Infinity ? safeKwh : t.max;
  }

  const totalMillimes = tranches.reduce((sum, t) => sum + t.cost, 0);
  const effectiveRateMillimes = safeKwh > 0 ? totalMillimes / safeKwh : 0;

  return {
    totalKwh: parseFloat(safeKwh.toFixed(3)),
    tranches,
    totalMillimes: parseFloat(totalMillimes.toFixed(2)),
    totalTND: parseFloat((totalMillimes / 1000).toFixed(3)),
    effectiveRateMillimes: parseFloat(effectiveRateMillimes.toFixed(1)),
  };
}

export interface STEGNetSavingsSummary {
  grossHouseKwh: number;
  solarOffsetKwh: number;
  netGridImportKwh: number;
  grossBill: STEGCalculationResult;
  netGridBill: STEGCalculationResult;
  solarSavingsTND: number;
  p2pRevenueTND: number;
  netPayableOrProfitTND: number;
}

/**
 * Compare gross household consumption against net STEG grid import after solar self-consumption & P2P sales.
 */
export function calculateSTEGNetSummary(
  grossHouseKwh: number,
  solarOffsetKwh: number,
  p2pRevenueTND = 0
): STEGNetSavingsSummary {
  const safeGross = Math.max(0, grossHouseKwh);
  const safeSolar = Math.max(0, Math.min(safeGross, solarOffsetKwh));
  const netGridImportKwh = Math.max(0, safeGross - safeSolar);

  const grossBill = calculateSTEGBill(safeGross);
  const netGridBill = calculateSTEGBill(netGridImportKwh);
  const solarSavingsTND = parseFloat((grossBill.totalTND - netGridBill.totalTND).toFixed(3));
  const netPayableOrProfitTND = parseFloat((netGridBill.totalTND - p2pRevenueTND).toFixed(3));

  return {
    grossHouseKwh: parseFloat(safeGross.toFixed(2)),
    solarOffsetKwh: parseFloat(safeSolar.toFixed(2)),
    netGridImportKwh: parseFloat(netGridImportKwh.toFixed(2)),
    grossBill,
    netGridBill,
    solarSavingsTND,
    p2pRevenueTND: parseFloat(p2pRevenueTND.toFixed(3)),
    netPayableOrProfitTND,
  };
}
