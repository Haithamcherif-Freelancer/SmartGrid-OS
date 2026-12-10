import { Home } from '../types';

export interface P2PAdvisorSummary {
  verdict: 'SELL SURPLUS ENERGY' | 'OPTIMAL BALANCE / PARTIAL SELL' | 'KEEP FOR RESILIENCE';
  type: 'sell' | 'partial' | 'keep';
  headline: string;
  rationale: string;
  availableSellKwh: number;
  recommendedSellKwh: number;
  potentialRevenue: number;
  arbitrageSpreadPerKwh: number;
  arbitragePremiumPct: number;
}

/**
 * Returns true when buffer/bank charge reaches the P2P sell threshold.
 */
export function checkP2PTrigger(chargePct: number, thresholdPct: number): boolean {
  return chargePct >= thresholdPct;
}

/**
 * Calculate available kWh above the property's reserve guard.
 */
export function calculateAvailableSurplusKwh(home: Pick<Home, 'capacity' | 'level' | 'reserve'>): number {
  if (!home || home.capacity <= 0) return 0;
  const raw = ((home.level - home.reserve) / 100) * home.capacity;
  return Math.max(0, parseFloat(raw.toFixed(2)));
}

/**
 * Preview earnings for a proposed kWh sale.
 */
export function calculateEarnings(
  kwhToSell: number,
  ratePerKwh: number
): { kwhToSell: number; ratePerKwh: number; totalTND: number } {
  return {
    kwhToSell: parseFloat(kwhToSell.toFixed(2)),
    ratePerKwh,
    totalTND: parseFloat((kwhToSell * ratePerKwh).toFixed(3)),
  };
}

/**
 * Estimate remaining battery runtime in minutes given current net drain load in watts.
 */
export function estimateRuntime(
  chargePct: number,
  capacityKwh: number,
  loadW: number
): number {
  if (loadW <= 0) return Infinity;
  const energyKwh = (Math.max(0, chargePct) / 100) * capacityKwh;
  return (energyKwh / (loadW / 1000)) * 60;
}

/**
 * Autonomous P2P Arbitrage Advisor (from haitham EndOfMonthDashboard).
 */
export function getP2PAdvisorRecommendation(home: Home): P2PAdvisorSummary {
  const availableSellKwh = calculateAvailableSurplusKwh(home);
  const currentKwhInBattery = (home.capacity * home.level) / 100;
  const potentialRevenue = parseFloat((availableSellKwh * home.sellPrice).toFixed(2));
  const arbitrageSpreadPerKwh = parseFloat((home.sellPrice - home.gridPrice).toFixed(3));
  const arbitragePremiumPct = home.gridPrice > 0
    ? Math.round(((home.sellPrice - home.gridPrice) / home.gridPrice) * 100)
    : 0;

  if (home.level <= home.reserve + 5) {
    return {
      verdict: 'KEEP FOR RESILIENCE',
      type: 'keep',
      headline: `Battery (${home.level.toFixed(0)}%) is near Reserve Guard (${home.reserve}%)`,
      rationale:
        'P2P export paused to protect vital household loads and prevent STEG grid import charges.',
      availableSellKwh,
      recommendedSellKwh: 0,
      potentialRevenue,
      arbitrageSpreadPerKwh,
      arbitragePremiumPct,
    };
  }

  if (home.level <= home.reserve + 15) {
    const partial = parseFloat((availableSellKwh * 0.5).toFixed(2));
    return {
      verdict: 'OPTIMAL BALANCE / PARTIAL SELL',
      type: 'partial',
      headline: `Moderate Buffer (${availableSellKwh.toFixed(1)} kWh above reserve)`,
      rationale: `You can safely sell up to ${partial} kWh while keeping an evening cushion above ${home.reserve}%.`,
      availableSellKwh,
      recommendedSellKwh: partial,
      potentialRevenue,
      arbitrageSpreadPerKwh,
      arbitragePremiumPct,
    };
  }

  return {
    verdict: 'SELL SURPLUS ENERGY',
    type: 'sell',
    headline: `Surplus of ${availableSellKwh.toFixed(1)} kWh Available Above Reserve`,
    rationale: `Battery holds ${home.level.toFixed(0)}% (${currentKwhInBattery.toFixed(1)} kWh). Exporting surplus at ${home.sellPrice.toFixed(2)} ${home.currency}/kWh earns +${potentialRevenue.toFixed(2)} ${home.currency} with zero compromise to vital circuits.`,
    availableSellKwh,
    recommendedSellKwh: availableSellKwh,
    potentialRevenue,
    arbitrageSpreadPerKwh,
    arbitragePremiumPct,
  };
}
