import {
  Activity,
  Layers,
  Share2,
  FileText,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Shield,
  Zap,
} from 'lucide-react';
import { useGridStore, type TabId } from '../store/gridStore';
import type { Home } from '../types';

interface TeslaDockProps {
  currentTab: TabId;
  setCurrentTab: (tab: TabId) => void;
  activeHome: Home | undefined;
  openBidsCount: number;
  is3DExpanded: boolean;
  onToggle3DExpand: () => void;
}

const DOCK_ITEMS: { id: TabId; label: string; icon: typeof Activity }[] = [
  { id: 'blueprint', label: 'Energy', icon: Activity },
  { id: 'zones', label: 'Zones & CAD', icon: Layers },
  { id: 'marketplace', label: 'P2P Trade', icon: Share2 },
  { id: 'invoice', label: 'Invoices', icon: FileText },
];

export default function TeslaDock({
  currentTab,
  setCurrentTab,
  activeHome,
  openBidsCount,
  is3DExpanded,
  onToggle3DExpand,
}: TeslaDockProps) {
  const { updateHomeSettings, simulateBuyerRequest } = useGridStore();
  const reserve = activeHome?.reserve ?? 30;

  const stepReserve = (delta: number) => {
    if (!activeHome) return;
    const next = Math.max(0, Math.min(80, reserve + delta));
    void updateHomeSettings(activeHome.id, { reserve: next });
  };

  return (
    <footer
      className="no-print"
      style={{
        height: 'var(--dock-h)',
        flexShrink: 0,
        background: 'var(--bg-dock)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderTop: '1px solid var(--border-color)',
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        zIndex: 250,
      }}
    >
      {/* Left Quick Control: Tesla-style Reserve Guard Stepper */}
      <div
        className="hide-sm"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          borderRadius: 999,
          padding: '4px 10px',
        }}
        title="Reserve Guard % (minimum SoC kept for vital circuits)"
      >
        <Shield size={13} color="var(--accent-cyan)" />
        <span
          className="mono"
          style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}
        >
          RES
        </span>
        <button
          onClick={() => stepReserve(-5)}
          className="btn-icon"
          style={{ padding: 3, borderRadius: '50%' }}
          aria-label="Decrease Reserve"
        >
          <ChevronLeft size={16} />
        </button>
        <span
          className="mono"
          style={{
            fontSize: '0.88rem',
            fontWeight: 800,
            color: 'var(--text-main)',
            minWidth: 36,
            textAlign: 'center',
          }}
        >
          {reserve}%
        </span>
        <button
          onClick={() => stepReserve(5)}
          className="btn-icon"
          style={{ padding: 3, borderRadius: '50%' }}
          aria-label="Increase Reserve"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Center App Launcher Dock */}
      <nav
        aria-label="Cockpit Navigation"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          flex: 1,
        }}
      >
        {DOCK_ITEMS.map(item => {
          const Icon = item.icon;
          const active = !is3DExpanded && currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                if (is3DExpanded) onToggle3DExpand();
                setCurrentTab(item.id);
              }}
              className={`tesla-dock-btn ${active ? 'active' : ''}`}
            >
              <div style={{ position: 'relative', display: 'inline-flex' }}>
                <Icon size={19} strokeWidth={active ? 2.3 : 1.8} />
                {item.id === 'marketplace' && openBidsCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -6,
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: 'var(--accent-violet)',
                      color: '#fff',
                      fontSize: '0.56rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {openBidsCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Quick Actions: Simulate Bid + Full 3D Toggle */}
      <div className="hide-sm" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={() => void simulateBuyerRequest()}
          className="btn btn-secondary btn-sm"
          style={{ borderRadius: 999, fontSize: '0.72rem', padding: '6px 12px' }}
          title="Simulate an incoming P2P neighbor buyer bid"
        >
          <Zap size={12} color="var(--accent-violet)" />
          <span>Sim Bid</span>
        </button>

        <button
          onClick={onToggle3DExpand}
          className={`btn btn-sm ${is3DExpanded ? 'btn-primary' : 'btn-secondary'}`}
          style={{ borderRadius: 999, fontSize: '0.72rem', padding: '6px 12px' }}
          title="Toggle Full-Screen 3D Home Twin"
        >
          {is3DExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          <span>{is3DExpanded ? 'Split View' : '3D Focus'}</span>
        </button>
      </div>
    </footer>
  );
}
