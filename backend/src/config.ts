import dotenv from 'dotenv';
dotenv.config();

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
];

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : DEFAULT_CORS_ORIGINS,

  // Nominal 48V LiFePO4 pack voltage for telemetry calculations
  nominalVoltage: 48,

  // P2P Defaults
  p2pSellThresholdPct: parseFloat(process.env.P2P_SELL_THRESHOLD_PCT || '90'),
  p2pRatePerKwh: parseFloat(process.env.P2P_RATE_PER_KWH || '0.45'),

  // Simulation loop timing
  tickIntervalMs: parseInt(process.env.TICK_INTERVAL_MS || '2000', 10),
  simMinutesPerTick: parseFloat(process.env.SIM_MINUTES_PER_TICK || '5'),
} as const;
