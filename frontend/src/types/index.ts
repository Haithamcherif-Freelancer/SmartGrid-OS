// ─── Exact Shared Domain Types (matching backend/src/types.ts) ──────────────

export type BatteryRole = 'primary' | 'buffer' | 'expansion';
export type BatteryChemistry =
  | 'LFP (Lithium Iron Phosphate)'
  | 'NMC (Nickel Manganese Cobalt)'
  | 'Sodium-Ion'
  | 'Solid State Li-Metal'
  | string;

export interface BatteryPack {
  id: string;
  name: string;
  role: BatteryRole;
  capacity: number;         // kWh rated
  level: number;            // % SoC (0 - maxCharge)
  chemistry: BatteryChemistry;
  installDate: string;      // YYYY-MM-DD
  lifespanYears: number;    // default 10
  description: string;
  healthSoH: number;        // % State of Health
  cyclesCount: number;
  voltageV?: number;
  currentA?: number;
  tempC?: number;
  runtimeMinutes?: number;
  status?: 'CHARGING' | 'DISCHARGING' | 'BALANCING' | 'STANDBY';
}

export interface Device {
  id: string;
  name: string;
  watts: number;
  quantity: number;
  hoursPerDay: number;
}

export type ZoneOperationalState = 'ON' | 'WARNING' | 'CUT';

export interface Zone {
  id: string;
  name: string;
  priority: number;         // 1 = Vital (never cut)
  cutOffPercent: number;
  restorePercent: number;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  devices: Device[];
  state?: ZoneOperationalState;
  isActive?: boolean;
  loadW?: number;
  dailyKwh?: number;
  accumulatedKwh?: number;
}

export interface Home {
  id: string;
  name: string;
  capacity: number;         // total kWh across packs
  level: number;            // weighted % SoC
  maxCharge: number;        // % cap (default 95)
  reserve: number;          // % reserve guard (default 30)
  sellPrice: number;        // TND/kWh P2P rate
  gridPrice: number;        // flat reference rate (TND/kWh)
  currency: string;
  solarKwp: number;         // peak kWp
  sunHours: number;         // avg sun hours/day
  walletBalance: number;
  batteries: BatteryPack[];
  zones: Zone[];
}

export interface P2POffer {
  id: string;
  homeId: string;
  availableKwh: number;
  pricePerKwh: number;
  createdAt: string;
}

export interface P2PRequest {
  id: string;
  buyerAlias: string;
  kwh: number;
  percentOfCapacity: number;
  price: number;
  pricePerKwh: number;
  status: 'open' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
}

export interface TradeRecord {
  id: string;
  requestId?: string;
  sellerHomeId: string;
  buyerAlias: string;
  kwh: number;
  ratePerKwh: number;
  amount: number;
  type: 'p2p_bid' | 'grid_injection';
  status: 'confirmed' | 'pending' | 'rejected';
  timestamp: string;
}

export interface GridNotification {
  id: string;
  type:
    | 'info'
    | 'zone_warning'
    | 'zone_cut'
    | 'zone_restored'
    | 'trade_request'
    | 'trade_accepted'
    | 'battery_added'
    | 'battery_removed'
    | 'p2p_ready';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  data?: unknown;
}

export interface StoreData {
  homes: Home[];
  activeHomeId: string;
  offers: P2POffer[];
  requests: P2PRequest[];
  trades: TradeRecord[];
  notifications: GridNotification[];
}

export interface LoadSheddingSummary {
  level: 0 | 1 | 2 | 3;
  activeZones: string[];
  cutZones: string[];
  warningZones: string[];
  message: string;
  color: 'green' | 'yellow' | 'orange' | 'red';
}

export interface SolarTelemetry {
  generationW: number;
  dailyKwh: number;
  irradiance: number;
  weatherFactor: number;
  capacityUtilPct: number;
}

export interface BatteryBankTelemetry {
  totalCapacityKwh: number;
  chargePct: number;
  storedKwh: number;
  reserveKwh: number;
  maxChargeKwh: number;
  availableToSellKwh: number;
  primaryPct: number;
  bufferPct: number;
  b2SupportKw: number;
  avgVoltageV: number;
  totalCurrentA: number;
  avgTempC: number;
  runtimeMinutes: number;
  packs: BatteryPack[];
}

export interface GridTelemetry {
  timestamp: string;
  homeId: string;
  homeName: string;
  isRunning: boolean;
  simSpeed: number;
  simDay: number;
  simHour: number;
  simulatedTimeMs: number;
  solar: SolarTelemetry;
  batteryBank: BatteryBankTelemetry;
  totalLoadW: number;
  nominalLoadW: number;
  applianceSurgeW: number;
  peakLoadW: number;
  netPowerW: number;
  gridDrawW: number;
  monthlyGridImportKwh: number;
  monthlySolarOffsetKwh: number;
  accumulatedHouseKwh: number;
  deviceAccumulatedKwh: Record<string, number>;
  zones: Zone[];
  loadShedding: LoadSheddingSummary;
  p2pAlert: boolean;
  walletBalance: number;
}

// ─── STEG Billing Response Types ─────────────────────────────────────────────

export interface TrancheDetail {
  label: string;
  range: string;
  kwh: number;
  rate: number;
  cost: number;
}

export interface STEGCalculationResult {
  totalKwh: number;
  tranches: TrancheDetail[];
  totalMillimes: number;
  totalTND: number;
  effectiveRateMillimes: number;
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

export interface STEGSimulateResponse extends STEGCalculationResult {
  summary?: STEGNetSavingsSummary;
}

// ─── Frontend Calculation Breakdown (haitham style) ──────────────────────────

export interface DeviceBreakdown extends Device {
  totalWatts: number;
  dailyKwh: number;
  periodKwh: number;
  periodCost: number;
}

export interface ZoneSummary extends Zone {
  state: ZoneOperationalState;
  isCut: boolean;
  totalWatts: number;
  totalKw: number;
  dailyKwh: number;
  periodKwh: number;
  periodCost: number;
  consumptionShare: number;
  devicesBreakdown: DeviceBreakdown[];
}

export interface CalculationsSummary {
  periodDays: number;
  isLiveMode: boolean;
  currency: string;
  gridPrice: number;
  sellPrice: number;
  capacity: number;
  currentLevel: number;
  currentKwhInBattery: number;
  reservePercent: number;
  reserveKwh: number;
  maxChargePercent: number;
  availableSellKwh: number;
  potentialRevenue: number;
  walletBalance: number;
  totalNominalWatts: number;
  totalActiveWatts: number;
  activeLoadKw: number;
  totalDailyKwh: number;
  totalPeriodKwh: number;
  totalPeriodCost: number;
  zonesSummary: ZoneSummary[];
}
