import { create } from 'zustand';
import type { BatteryPack, Device, GridNotification, GridTelemetry, Home, StoreData, Zone } from '../types';

export type TabId = 'blueprint' | 'zones' | 'invoice' | 'marketplace';
export type Theme = 'dark' | 'light';

interface GridStore {
  isConnected: boolean;
  telemetry: GridTelemetry | null;
  storeData: StoreData | null;
  theme: Theme;
  activeTab: TabId;
  activeHomeId: string | null;
  notifications: GridNotification[];
  unreadCount: number;
  lastError: string | null;
  powerHistory: Array<{
    time: string;
    solarKw: number;
    loadKw: number;
    gridKw: number;
    b1Pct: number;
    b2Pct: number;
  }>;

  setConnected: (v: boolean) => void;
  setTelemetry: (t: GridTelemetry) => void;
  setStoreData: (d: StoreData) => void;
  pushNotification: (n: GridNotification) => void;
  clearError: () => void;
  toggleTheme: () => void;
  setActiveTab: (tab: TabId) => void;
  refreshStoreData: () => Promise<void>;

  switchHome: (homeId: string) => Promise<void>;
  createHome: (payload: Partial<Home>) => Promise<void>;
  deleteHome: (homeId: string) => Promise<void>;
  updateHomeSettings: (homeId: string, patch: Partial<Home>) => Promise<void>;
  setBatteryLevel: (level: number, role?: 'primary' | 'buffer' | 'all') => Promise<void>;
  addBattery: (homeId: string, bat: Partial<BatteryPack>) => Promise<void>;
  updateBattery: (homeId: string, batId: string, patch: Partial<BatteryPack>) => Promise<void>;
  deleteBattery: (homeId: string, batId: string) => Promise<void>;
  addZone: (homeId: string, zone: Partial<Zone>) => Promise<void>;
  updateZoneLocal: (homeId: string, zoneId: string, patch: Partial<Zone>) => void;
  updateZone: (homeId: string, zoneId: string, patch: Partial<Zone>) => Promise<void>;
  deleteZone: (homeId: string, zoneId: string) => Promise<void>;
  addDevice: (homeId: string, zoneId: string, dev: Partial<Device>) => Promise<void>;
  updateDevice: (homeId: string, zoneId: string, devId: string, patch: Partial<Device>) => Promise<void>;
  deleteDevice: (homeId: string, zoneId: string, devId: string) => Promise<void>;
  respondTradeRequest: (requestId: string, action: 'accept' | 'decline') => Promise<boolean>;
  simulateBuyerRequest: () => Promise<void>;
  sellDirectToGrid: (homeId: string, kwhToSell: number) => Promise<{ ok: boolean; error?: string }>;
  markAllNotificationsRead: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  sendSimControl: (type: string, value?: unknown, role?: 'primary' | 'buffer' | 'all') => Promise<void>;
}

const API = '/api/v1';

async function apiRequest(
  url: string,
  options: RequestInit | undefined,
  setError: (msg: string | null) => void,
  fallbackMsg: string
): Promise<Response | null> {
  try {
    const res = await fetch(url, options);
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setError(err.error || `${fallbackMsg} (${res.status})`);
      return null;
    }
    setError(null);
    return res;
  } catch (err) {
    setError(err instanceof Error ? err.message : fallbackMsg);
    return null;
  }
}

export const useGridStore = create<GridStore>((set, get) => ({
  isConnected: false,
  telemetry: null,
  storeData: null,
  theme: (localStorage.getItem('hep_theme') as Theme) || 'dark',
  activeTab: 'blueprint',
  activeHomeId: null,
  notifications: [],
  unreadCount: 0,
  lastError: null,
  powerHistory: [],

  clearError: () => set({ lastError: null }),

  setConnected: (v) => set({ isConnected: v }),

  setTelemetry: (t) =>
    set((state) => {
      const pt = {
        time: `${String(Math.floor(t.simHour)).padStart(2, '0')}:${String(Math.floor((t.simHour % 1) * 60)).padStart(2, '0')}`,
        solarKw: parseFloat(((t.solar?.generationW ?? 0) / 1000).toFixed(2)),
        loadKw: parseFloat(((t.totalLoadW ?? 0) / 1000).toFixed(2)),
        gridKw: parseFloat(((t.gridDrawW ?? 0) / 1000).toFixed(2)),
        b1Pct: t.batteryBank?.primaryPct ?? t.batteryBank?.chargePct ?? 0,
        b2Pct: t.batteryBank?.bufferPct ?? t.batteryBank?.chargePct ?? 0,
      };
      const prev = state.powerHistory;
      const last = prev[prev.length - 1];
      const nextHistory =
        last && last.time === pt.time && last.solarKw === pt.solarKw && last.loadKw === pt.loadKw
          ? prev
          : [...prev.slice(-59), pt];

      const nextStore = state.storeData
        ? {
            ...state.storeData,
            homes: state.storeData.homes.map((h) =>
              h.id === t.homeId
                ? {
                    ...h,
                    level: t.batteryBank?.chargePct ?? h.level,
                    walletBalance: t.walletBalance ?? h.walletBalance,
                    batteries: t.batteryBank?.packs?.length ? t.batteryBank.packs : h.batteries,
                  }
                : h
            ),
          }
        : null;

      return {
        telemetry: t,
        powerHistory: nextHistory,
        storeData: nextStore ?? state.storeData,
      };
    }),

  setStoreData: (d) =>
    set({
      storeData: d,
      activeHomeId: d.activeHomeId || d.homes[0]?.id || null,
      notifications: d.notifications || [],
      unreadCount: (d.notifications || []).filter((n) => !n.read).length,
    }),

  pushNotification: (n) =>
    set((state) => {
      if (state.notifications.some((existing) => existing.id === n.id)) return state;
      const next = [n, ...state.notifications].slice(0, 50);
      return {
        notifications: next,
        unreadCount: next.filter((item) => !item.read).length,
      };
    }),

  toggleTheme: () =>
    set((state) => {
      const next: Theme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('hep_theme', next);
      return { theme: next };
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),

  refreshStoreData: async () => {
    const res = await apiRequest(
      `${API}/store`,
      undefined,
      msg => set({ lastError: msg }),
      'Failed to load grid store'
    );
    if (res) {
      const d = (await res.json()) as StoreData;
      get().setStoreData(d);
    }
  },

  switchHome: async (homeId) => {
    const res = await apiRequest(
      `${API}/homes/active`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ homeId }),
      },
      msg => set({ lastError: msg }),
      'Failed to switch property'
    );
    if (res) {
      const data = (await res.json()) as { store: StoreData };
      if (data.store) get().setStoreData(data.store);
    }
  },

  createHome: async (payload) => {
    const res = await apiRequest(
      `${API}/homes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      msg => set({ lastError: msg }),
      'Failed to create property'
    );
    if (res) await get().refreshStoreData();
  },

  deleteHome: async (homeId) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}`,
      { method: 'DELETE' },
      msg => set({ lastError: msg }),
      'Failed to delete property'
    );
    if (res) await get().refreshStoreData();
  },

  updateHomeSettings: async (homeId, patch) => {
    set((state) => {
      if (!state.storeData) return state;
      return {
        storeData: {
          ...state.storeData,
          homes: state.storeData.homes.map((h) => (h.id === homeId ? { ...h, ...patch } : h)),
        },
      };
    });
    await apiRequest(
      `${API}/homes/${homeId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
      msg => set({ lastError: msg }),
      'Failed to update property settings'
    );
  },

  setBatteryLevel: async (level, role = 'all') => {
    await get().sendSimControl('set_battery', level, role);
  },

  addBattery: async (homeId, bat) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/batteries`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bat),
      },
      msg => set({ lastError: msg }),
      'Failed to add battery pack'
    );
    if (res) await get().refreshStoreData();
  },

  updateBattery: async (homeId, batId, patch) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/batteries/${batId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
      msg => set({ lastError: msg }),
      'Failed to update battery pack'
    );
    if (res) await get().refreshStoreData();
  },

  deleteBattery: async (homeId, batId) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/batteries/${batId}`,
      { method: 'DELETE' },
      msg => set({ lastError: msg }),
      'Failed to delete battery pack'
    );
    if (res) await get().refreshStoreData();
  },

  addZone: async (homeId, zone) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/zones`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zone),
      },
      msg => set({ lastError: msg }),
      'Failed to add zone'
    );
    if (res) await get().refreshStoreData();
  },

  updateZoneLocal: (homeId, zoneId, patch) =>
    set((state) => {
      if (!state.storeData) return state;
      return {
        storeData: {
          ...state.storeData,
          homes: state.storeData.homes.map((h) =>
            h.id === homeId
              ? { ...h, zones: h.zones.map((z) => (z.id === zoneId ? { ...z, ...patch } : z)) }
              : h
          ),
        },
      };
    }),

  updateZone: async (homeId, zoneId, patch) => {
    get().updateZoneLocal(homeId, zoneId, patch);
    await apiRequest(
      `${API}/homes/${homeId}/zones/${zoneId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
      msg => set({ lastError: msg }),
      'Failed to update zone'
    );
  },

  deleteZone: async (homeId, zoneId) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/zones/${zoneId}`,
      { method: 'DELETE' },
      msg => set({ lastError: msg }),
      'Failed to delete zone'
    );
    if (res) await get().refreshStoreData();
  },

  addDevice: async (homeId, zoneId, dev) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/zones/${zoneId}/devices`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dev),
      },
      msg => set({ lastError: msg }),
      'Failed to add device'
    );
    if (res) await get().refreshStoreData();
  },

  updateDevice: async (homeId, zoneId, devId, patch) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/zones/${zoneId}/devices/${devId}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
      msg => set({ lastError: msg }),
      'Failed to update device'
    );
    if (res) await get().refreshStoreData();
  },

  deleteDevice: async (homeId, zoneId, devId) => {
    const res = await apiRequest(
      `${API}/homes/${homeId}/zones/${zoneId}/devices/${devId}`,
      { method: 'DELETE' },
      msg => set({ lastError: msg }),
      'Failed to delete device'
    );
    if (res) await get().refreshStoreData();
  },

  respondTradeRequest: async (requestId, action) => {
    const sellerHomeId = get().activeHomeId ?? undefined;
    const res = await apiRequest(
      `${API}/p2p/requests/${requestId}/respond`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, sellerHomeId }),
      },
      msg => set({ lastError: msg }),
      'Failed to respond to P2P request'
    );
    if (!res) return false;
    await get().refreshStoreData();
    return true;
  },

  simulateBuyerRequest: async () => {
    const res = await apiRequest(
      `${API}/p2p/requests/simulate`,
      { method: 'POST' },
      msg => set({ lastError: msg }),
      'Cannot simulate buyer request'
    );
    if (res) await get().refreshStoreData();
  },

  sellDirectToGrid: async (homeId, kwhToSell) => {
    try {
      const res = await fetch(`${API}/p2p/sell`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ homeId, kwhToSell }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: err.error || 'Failed to execute P2P grid injection' };
      }
      set({ lastError: null });
      await get().refreshStoreData();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to execute P2P grid injection',
      };
    }
  },

  markAllNotificationsRead: async () => {
    const res = await apiRequest(
      `${API}/notifications/read-all`,
      { method: 'POST' },
      msg => set({ lastError: msg }),
      'Failed to mark notifications read'
    );
    if (res) await get().refreshStoreData();
  },

  clearNotifications: async () => {
    const res = await apiRequest(
      `${API}/notifications`,
      { method: 'DELETE' },
      msg => set({ lastError: msg }),
      'Failed to clear notifications'
    );
    if (res) await get().refreshStoreData();
  },

  sendSimControl: async (type, value, role) => {
    await apiRequest(
      `${API}/sim/control`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, value, role }),
      },
      msg => set({ lastError: msg }),
      'Failed to send simulator control'
    );
  },
}));
