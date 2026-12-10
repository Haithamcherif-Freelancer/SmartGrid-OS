import fs from 'fs';
import path from 'path';
import { BatteryPack, Home, StoreData, Zone } from '../types';

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'smart_grid_store.json');

export function createDefaultSeed(): StoreData {
  const now = Date.now();
  return {
    activeHomeId: 'home-1',
    homes: [
      {
        id: 'home-1',
        name: 'Villa Carthage (Main Residence)',
        capacity: 24.0,
        level: 78.5,
        maxCharge: 95,
        reserve: 30,
        sellPrice: 0.45,
        gridPrice: 0.28,
        currency: 'TND',
        solarKwp: 6.5,
        sunHours: 5.8,
        walletBalance: 142.5,
        batteries: [
          {
            id: 'bat-1',
            name: 'B1 — Primary LFP Storage Pack',
            role: 'primary',
            capacity: 12.0,
            level: 72,
            chemistry: 'LFP (Lithium Iron Phosphate)',
            installDate: '2024-03-10',
            lifespanYears: 10,
            description:
              'Primary household storage unit powering Priority 1-4 zones. 10-Year rated design life (~4,000 cycles at 80% DoD) with automated BMS balancing.',
            healthSoH: 96,
            cyclesCount: 580,
          },
          {
            id: 'bat-2',
            name: 'B2 — P2P Buffer & Support Pack',
            role: 'buffer',
            capacity: 12.0,
            level: 85,
            chemistry: 'LFP (Lithium Iron Phosphate)',
            installDate: '2025-01-15',
            lifespanYears: 10,
            description:
              'Dedicated reserve & P2P surplus buffer. Automatically supports B1 when B2 > B1 + 5% and unlocks grid injection at >= 90% SoC.',
            healthSoH: 99,
            cyclesCount: 210,
          },
        ],
        zones: [
          {
            id: 'zone-1',
            name: 'Vital Systems & Security',
            priority: 1,
            cutOffPercent: 0,
            restorePercent: 0,
            color: '#10b981',
            x: 40,
            y: 40,
            width: 330,
            height: 230,
            devices: [
              { id: 'dev-1', name: 'Smart Gateway & Optical ONT', watts: 35, quantity: 2, hoursPerDay: 24 },
              { id: 'dev-2', name: 'CCTV & Alarm Mesh Hub', watts: 50, quantity: 1, hoursPerDay: 24 },
              { id: 'dev-3', name: 'Emergency Medical Fridge', watts: 90, quantity: 1, hoursPerDay: 18 },
            ],
          },
          {
            id: 'zone-2',
            name: 'Kitchen & Refrigeration',
            priority: 2,
            cutOffPercent: 30,
            restorePercent: 38,
            color: '#06b6d4',
            x: 400,
            y: 40,
            width: 330,
            height: 240,
            devices: [
              { id: 'dev-4', name: 'Dual Inverter Refrigerator A++', watts: 180, quantity: 1, hoursPerDay: 14 },
              { id: 'dev-5', name: 'Induction Cooking Hob', watts: 1800, quantity: 1, hoursPerDay: 1.5 },
              { id: 'dev-6', name: 'Dishwasher Eco Cycle', watts: 1200, quantity: 1, hoursPerDay: 1.2 },
            ],
          },
          {
            id: 'zone-3',
            name: 'Living Room & Home Office',
            priority: 3,
            cutOffPercent: 40,
            restorePercent: 48,
            color: '#f59e0b',
            x: 40,
            y: 300,
            width: 330,
            height: 240,
            devices: [
              { id: 'dev-7', name: 'Workstation PC & Dual 4K Displays', watts: 280, quantity: 1, hoursPerDay: 8 },
              { id: 'dev-8', name: '65" OLED TV & Soundbar', watts: 140, quantity: 1, hoursPerDay: 5 },
              { id: 'dev-9', name: 'Architectural LED Lighting', watts: 18, quantity: 8, hoursPerDay: 6 },
            ],
          },
          {
            id: 'zone-4',
            name: 'Master Suite & Climate HVAC',
            priority: 4,
            cutOffPercent: 60,
            restorePercent: 70,
            color: '#ef4444',
            x: 400,
            y: 310,
            width: 330,
            height: 230,
            devices: [
              { id: 'dev-10', name: 'Multi-Split AC / Heat Pump', watts: 1500, quantity: 1, hoursPerDay: 6 },
              { id: 'dev-11', name: 'Smart Water Heater Booster', watts: 1200, quantity: 1, hoursPerDay: 2 },
              { id: 'dev-12', name: 'EV Trickle Charger', watts: 2200, quantity: 1, hoursPerDay: 1.5 },
            ],
          },
        ],
      },
      {
        id: 'home-2',
        name: 'Sidi Bou Said Eco Haven',
        capacity: 20.0,
        level: 70.0,
        maxCharge: 95,
        reserve: 30,
        sellPrice: 0.50,
        gridPrice: 0.28,
        currency: 'TND',
        solarKwp: 8.2,
        sunHours: 6.2,
        walletBalance: 96.0,
        batteries: [
          {
            id: 'sb-bat-1',
            name: 'B1 — Primary Eco Pack',
            role: 'primary',
            capacity: 10.0,
            level: 66,
            chemistry: 'LFP (Lithium Iron Phosphate)',
            installDate: '2023-06-15',
            lifespanYears: 10,
            description: '10-Year rated design life (~4,000 cycles). High-efficiency stationary storage module.',
            healthSoH: 94,
            cyclesCount: 820,
          },
          {
            id: 'sb-bat-2',
            name: 'B2 — Expansion P2P Buffer',
            role: 'buffer',
            capacity: 10.0,
            level: 74,
            chemistry: 'LFP (Lithium Iron Phosphate)',
            installDate: '2025-01-20',
            lifespanYears: 10,
            description: '10-Year rated expansion pack for increased autonomy and surplus P2P sales.',
            healthSoH: 99,
            cyclesCount: 210,
          },
        ],
        zones: [
          {
            id: 'sb-zone-1',
            name: 'Vital Automation & Servers',
            priority: 1,
            cutOffPercent: 0,
            restorePercent: 0,
            color: '#10b981',
            x: 40,
            y: 40,
            width: 340,
            height: 230,
            devices: [
              { id: 'sb-dev-1', name: 'IoT Energy Gateway & Security', watts: 60, quantity: 1, hoursPerDay: 24 },
            ],
          },
          {
            id: 'sb-zone-2',
            name: 'Living Space & Studio Lab',
            priority: 2,
            cutOffPercent: 35,
            restorePercent: 45,
            color: '#06b6d4',
            x: 410,
            y: 40,
            width: 340,
            height: 230,
            devices: [
              { id: 'sb-dev-2', name: 'Studio Audio Monitors & PC', watts: 350, quantity: 1, hoursPerDay: 6 },
              { id: 'sb-dev-3', name: 'Studio Mini-Split AC', watts: 1100, quantity: 1, hoursPerDay: 5 },
            ],
          },
        ],
      },
    ],
    offers: [
      {
        id: 'offer-1',
        homeId: 'home-1',
        availableKwh: 11.64,
        pricePerKwh: 0.45,
        createdAt: new Date(now).toISOString(),
      },
    ],
    requests: [
      {
        id: 'req-1',
        buyerAlias: 'Microgrid Node #402',
        kwh: 2.5,
        percentOfCapacity: 10,
        price: 1.13,
        pricePerKwh: 0.45,
        status: 'open',
        createdAt: new Date(now - 1000 * 60 * 12).toISOString(),
      },
      {
        id: 'req-2',
        buyerAlias: 'Anonymous Peer #891',
        kwh: 3.0,
        percentOfCapacity: 13,
        price: 1.35,
        pricePerKwh: 0.45,
        status: 'open',
        createdAt: new Date(now - 1000 * 60 * 5).toISOString(),
      },
    ],
    trades: [
      {
        id: 'trade-1',
        requestId: 'req-hist-1',
        sellerHomeId: 'home-1',
        buyerAlias: 'Anonymous Peer #114',
        kwh: 2.0,
        ratePerKwh: 0.45,
        amount: 0.90,
        type: 'p2p_bid',
        status: 'confirmed',
        timestamp: new Date(now - 1000 * 60 * 120).toISOString(),
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        type: 'info',
        title: 'SmartGrid Unified OS Online',
        message: 'Dual-battery balancing, hysteresis load controller & P2P microgrid broker active.',
        timestamp: new Date(now).toISOString(),
        read: false,
      },
    ],
  };
}

export function normalizeHome(raw: Partial<Home>): Home {
  const maxCharge = Math.min(100, Math.max(20, Number(raw.maxCharge ?? 95)));
  const reserve = Math.min(maxCharge - 5, Math.max(0, Number(raw.reserve ?? 30)));
  const fallbackLevel = Math.min(maxCharge, Math.max(0, Number(raw.level ?? 75)));

  let batteries: BatteryPack[] = Array.isArray(raw.batteries) ? raw.batteries.map((b, idx) => ({
    id: b.id || `bat-${Date.now()}-${idx}`,
    name: b.name || `Storage Pack #${idx + 1}`,
    role: b.role || (idx === 0 ? 'primary' : idx === 1 ? 'buffer' : 'expansion'),
    capacity: Math.max(0.5, Number(b.capacity) || 10),
    level: Math.min(maxCharge, Math.max(0, Number.isFinite(Number(b.level)) ? Number(b.level) : fallbackLevel)),
    chemistry: b.chemistry || 'LFP (Lithium Iron Phosphate)',
    installDate: b.installDate || new Date().toISOString().split('T')[0],
    lifespanYears: Number(b.lifespanYears) || 10,
    description: b.description || '10-Year rated design life (~4,000 cycles at 80% DoD) with automated BMS.',
    healthSoH: Math.min(100, Math.max(50, Number(b.healthSoH) || 100)),
    cyclesCount: Math.max(0, Number(b.cyclesCount) || 0),
  })) : [];

  if (batteries.length === 0) {
    const cap = Math.max(0.5, Number(raw.capacity) || 12);
    batteries = [
      {
        id: `bat-${Date.now()}`,
        name: `${raw.name || 'Primary'} Storage Pack`,
        role: 'primary',
        capacity: cap,
        level: fallbackLevel,
        chemistry: 'LFP (Lithium Iron Phosphate)',
        installDate: new Date().toISOString().split('T')[0],
        lifespanYears: 10,
        description: '10-Year rated design life (~4,000 cycles at 80% DoD) with automated BMS.',
        healthSoH: 100,
        cyclesCount: 0,
      },
    ];
  }

  const totalCapacity = batteries.reduce((s, b) => s + b.capacity, 0);
  const weightedLevel = totalCapacity > 0
    ? batteries.reduce((s, b) => s + b.capacity * b.level, 0) / totalCapacity
    : 0;

  const zones: Zone[] = Array.isArray(raw.zones)
    ? raw.zones.map((z, idx) => {
        const priority = Math.max(1, Number(z.priority) || idx + 1);
        const cutOffPercent = priority === 1 ? 0 : Math.min(95, Math.max(0, Number(z.cutOffPercent) || 30));
        const restorePercent = priority === 1
          ? 0
          : Math.min(100, Math.max(cutOffPercent + 1, Number(z.restorePercent) || cutOffPercent + 8));
        return {
          id: z.id || `zone-${Date.now()}-${idx}`,
          name: z.name || `Zone ${priority}`,
          priority,
          cutOffPercent,
          restorePercent,
          color: z.color || '#06b6d4',
          x: Number.isFinite(Number(z.x)) ? Number(z.x) : 40 + (idx % 2) * 360,
          y: Number.isFinite(Number(z.y)) ? Number(z.y) : 40 + Math.floor(idx / 2) * 260,
          width: Math.max(240, Number(z.width) || 330),
          height: Math.max(170, Number(z.height) || 230),
          devices: Array.isArray(z.devices)
            ? z.devices.map((d, dIdx) => ({
                id: d.id || `dev-${Date.now()}-${dIdx}`,
                name: d.name || 'Appliance',
                watts: Math.max(1, Number(d.watts) || 100),
                quantity: Math.max(1, Number(d.quantity) || 1),
                hoursPerDay: Math.min(24, Math.max(0.1, Number(d.hoursPerDay) || 4)),
              }))
            : [],
        };
      })
    : [];

  return {
    id: raw.id || `home-${Date.now()}`,
    name: raw.name || 'New Smart Property',
    capacity: parseFloat(totalCapacity.toFixed(2)),
    level: parseFloat(Math.min(maxCharge, Math.max(0, weightedLevel)).toFixed(2)),
    maxCharge,
    reserve,
    sellPrice: Math.max(0.01, Number(raw.sellPrice ?? 0.45)),
    gridPrice: Math.max(0.01, Number(raw.gridPrice ?? 0.28)),
    currency: raw.currency || 'TND',
    solarKwp: Math.max(0, Number(raw.solarKwp ?? 6.5)),
    sunHours: Math.max(0.5, Number(raw.sunHours ?? 5.8)),
    walletBalance: Math.max(0, Number(raw.walletBalance ?? 0)),
    batteries,
    zones,
  };
}

export class StoreRepository {
  private store: StoreData;

  constructor(private readonly filePath: string = DATA_FILE) {
    this.ensureDir();
    this.store = this.load();
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        return this.normalizeStore(parsed);
      }
    } catch (err) {
      console.error('[Store] Failed to load store JSON, using seed:', err);
    }
    const seed = createDefaultSeed();
    this.save(seed);
    return seed;
  }

  private normalizeStore(parsed: Partial<StoreData>): StoreData {
    const seed = createDefaultSeed();
    const homes = Array.isArray(parsed.homes) && parsed.homes.length > 0
      ? parsed.homes.map(normalizeHome)
      : seed.homes;
    const activeHomeId = parsed.activeHomeId && homes.some(h => h.id === parsed.activeHomeId)
      ? parsed.activeHomeId
      : homes[0].id;

    return {
      activeHomeId,
      homes,
      offers: Array.isArray(parsed.offers) ? parsed.offers : seed.offers,
      requests: Array.isArray(parsed.requests) ? parsed.requests : seed.requests,
      trades: Array.isArray(parsed.trades) ? parsed.trades : seed.trades,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : seed.notifications,
    };
  }

  public getStore(): StoreData {
    return this.store;
  }

  public save(data: StoreData = this.store): void {
    this.store = data;
    const tmpPath = `${this.filePath}.tmp`;
    try {
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      console.error('[Store] Failed to persist store JSON:', err);
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  public getActiveHome(): Home {
    const found = this.store.homes.find(h => h.id === this.store.activeHomeId);
    if (found) return found;
    this.store.activeHomeId = this.store.homes[0].id;
    return this.store.homes[0];
  }

  public setActiveHomeId(homeId: string): Home | null {
    const found = this.store.homes.find(h => h.id === homeId);
    if (!found) return null;
    this.store.activeHomeId = found.id;
    this.save();
    return found;
  }
}
