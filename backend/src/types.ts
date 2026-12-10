// ─── Shared Domain Types (Unified Smart Grid OS) ────────────────────────────

export type BatteryChemistry =
  | 'LFP (Lithium Iron Phosphate)'
  | 'NMC (Nickel Manganese Cobalt)'
  | 'Sodium-Ion'
  | 'Solid State Li-Metal';

export type BatteryRole = 'primary' | 'buffer' | 'expansion';

export interface BatteryPack {
  id: string;
  name: string;
  role: BatteryRole;
  capacity: number;         // kWh rated
  level: number;            // % SoC (0 - maxCharge)
  chemistry: BatteryChemistry | string;
  installDate: string;      // YYYY-MM-DD
  lifespanYears: number;    // default 10
  description: string;
  healthSoH: number;        // % State of Health
  cyclesCount: number;
  // Live telemetry computed by simulator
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
  // Live telemetry fields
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
  maxCharge: number;        // % cap (default 90)
  reserve: number;          // % reserve guard (default 30)
  sellPrice: number;        // TND/kWh P2P rate
  gridPrice: number;        // flat reference rate (TND/kWh)
  currency: 'TND' | 'EUR' | 'USD' | 'GBP' | string;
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
  percentOfCapacity?: number;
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
  type: 'info' | 'zone_warning' | 'zone_cut' | 'zone_restored' | 'trade_request' | 'trade_accepted' | 'battery_added' | 'battery_removed' | 'p2p_ready';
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
  irradiance: number;       // W/m^2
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
  primaryPct: number;       // B1 / primary average %
  bufferPct: number;        // B2 / buffer average %
  b2SupportKw: number;      // balancing flow from buffer -> primary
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
  simSpeed: number;         // multiplier (1, 10, 30, 120)
  simDay: number;
  simHour: number;          // 0 - 24 decimal
  simulatedTimeMs: number;
  solar: SolarTelemetry;
  batteryBank: BatteryBankTelemetry;
  totalLoadW: number;
  nominalLoadW: number;
  applianceSurgeW: number;
  peakLoadW: number;
  netPowerW: number;        // solar - load
  gridDrawW: number;        // STEG import when critically low
  monthlyGridImportKwh: number;
  monthlySolarOffsetKwh: number;
  accumulatedHouseKwh: number;
  deviceAccumulatedKwh: Record<string, number>;
  zones: Zone[];
  loadShedding: LoadSheddingSummary;
  p2pAlert: boolean;        // buffer >= threshold OR surplus > 2 kWh & buffer >= 85%
  walletBalance: number;
}

export interface TrancheDetail {
  label: string;
  range: string;
  kwh: number;
  rate: number;             // millimes / kWh
  cost: number;             // millimes
}

export interface STEGCalculationResult {
  totalKwh: number;
  tranches: TrancheDetail[];
  totalMillimes: number;
  totalTND: number;
  effectiveRateMillimes: number;
}

export type WsServerMessage =
  | { type: 'telemetry'; data: GridTelemetry }
  | { type: 'store_sync'; data: StoreData }
  | { type: 'notification'; data: GridNotification }
  | { type: 'error'; data: { message: string } };
