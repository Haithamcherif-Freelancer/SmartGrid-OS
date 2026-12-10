import { useState, useEffect, useRef } from 'react';
import {
  Zap,
  Home as HomeIcon,
  Bell,
  Moon,
  Sun,
  Plus,
  ChevronDown,
  Wallet,
  Check,
  AlertTriangle,
  Cloud,
  Trash2,
} from 'lucide-react';
import { useGridStore, type Theme } from '../store/gridStore';
import type { CalculationsSummary, GridTelemetry } from '../types';
import ConfirmModal from './ConfirmModal';

interface TeslaStatusBarProps {
  theme: Theme;
  toggleTheme: () => void;
  telemetry: GridTelemetry | null;
  calculations: CalculationsSummary;
  onOpenNotifications: () => void;
  onOpenNewHomeModal: () => void;
}

export default function TeslaStatusBar({
  theme,
  toggleTheme,
  telemetry,
  calculations,
  onOpenNotifications,
  onOpenNewHomeModal,
}: TeslaStatusBarProps) {
  const [homeDropdownOpen, setHomeDropdownOpen] = useState(false);
  const [pendingDeleteHome, setPendingDeleteHome] = useState<{ id: string; name: string } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { storeData, activeHomeId, unreadCount, isConnected, switchHome, deleteHome } = useGridStore();
  const homes = storeData?.homes || [];
  const activeHome = homes.find(h => h.id === activeHomeId) || homes[0];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setHomeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isDark = theme === 'dark';
  const simHour = telemetry?.simHour ?? 10.5;
  const simDay = telemetry?.simDay ?? 1;
  const hourInt = Math.floor(simHour);
  const minInt = Math.floor((simHour - hourInt) * 60);
  const timeStr = `${String(hourInt).padStart(2, '0')}:${String(minInt).padStart(2, '0')}`;

  const weatherFactor = telemetry?.solar?.weatherFactor ?? 1.0;
  const surgeW = telemetry?.applianceSurgeW ?? 0;
  const cutCount = calculations.zonesSummary.filter(z => z.state === 'CUT').length;
  const warnCount = calculations.zonesSummary.filter(z => z.state === 'WARNING').length;

  return (
    <header
      className="no-print"
      style={{
        height: 'var(--navbar-h)',
        flexShrink: 0,
        background: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border-color)',
        padding: '0 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        zIndex: 250,
      }}
    >
      {/* Left: Brand + Property Selector + Sim Clock */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: 'var(--accent-cyan)',
              color: isDark ? '#07080b' : '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Zap size={15} strokeWidth={2.6} />
          </div>
          <span
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 800,
              fontSize: '0.88rem',
              letterSpacing: '0.02em',
              color: 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span className="hide-xs">SMARTGRID</span>
            <span
              className={`pulse-dot ${isConnected ? 'on' : 'warning'}`}
              title={isConnected ? 'Live Telemetry Connected' : 'Reconnecting'}
            />
          </span>
        </div>

        {/* Property Switcher */}
        <div style={{ position: 'relative' }} ref={dropdownRef}>
          <button
            onClick={() => setHomeDropdownOpen(v => !v)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              fontSize: '0.75rem',
              fontWeight: 600,
              maxWidth: 165,
            }}
          >
            <HomeIcon size={12} color="var(--accent-cyan)" />
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activeHome?.name?.split('(')[0].trim() || 'Home'}
            </span>
            <ChevronDown size={12} style={{ opacity: 0.6, flexShrink: 0 }} />
          </button>

          {homeDropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                width: 270,
                maxWidth: '88vw',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                padding: 8,
                zIndex: 400,
                animation: 'slideUp 0.14s ease',
              }}
            >
              <div
                className="mono"
                style={{
                  padding: '4px 8px 6px',
                  fontSize: '0.62rem',
                  color: 'var(--text-dim)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Microgrid Sites
              </div>
              {homes.map(h => {
                const isActive = h.id === activeHome?.id;
                return (
                  <div
                    key={h.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <button
                      onClick={() => {
                        void switchHome(h.id);
                        setHomeDropdownOpen(false);
                      }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: isActive ? 'var(--accent-cyan-subtle)' : 'transparent',
                        color: isActive ? 'var(--accent-cyan)' : 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: isActive ? 700 : 500,
                        textAlign: 'left',
                        gap: 8,
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {h.name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                          {h.capacity} kWh
                        </span>
                        {isActive && <Check size={13} color="var(--accent-cyan)" />}
                      </div>
                    </button>
                    {homes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHomeDropdownOpen(false);
                          setPendingDeleteHome({ id: h.id, name: h.name });
                        }}
                        className="btn-icon"
                        style={{ padding: 6, color: 'var(--status-cut)' }}
                        aria-label={`Delete ${h.name}`}
                        title="Delete property"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
              <div style={{ height: 1, background: 'var(--border-subtle)', margin: '6px 0' }} />
              <button
                onClick={() => {
                  setHomeDropdownOpen(false);
                  onOpenNewHomeModal();
                }}
                className="btn btn-primary btn-sm"
                style={{ width: '100%' }}
              >
                <Plus size={13} />
                Add Property
              </button>
            </div>
          )}
        </div>

        {/* Sim Time Pill */}
        <span
          className="mono hide-sm"
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            padding: '3px 8px',
            borderRadius: 999,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-subtle)',
            whiteSpace: 'nowrap',
          }}
        >
          {timeStr} · DAY {simDay}
        </span>
      </div>

      {/* Center: Compact Environment & Shedding Status */}
      <div
        className="hide-md"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span
          className="mono"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.7rem',
            fontWeight: 600,
            color: weatherFactor < 0.7 ? 'var(--status-warning)' : 'var(--text-muted)',
          }}
        >
          {weatherFactor < 0.7 ? <Cloud size={13} /> : <Sun size={13} color="var(--solar-gold)" />}
          {weatherFactor < 0.7 ? 'OVERCAST 35%' : 'CLEAR SKY 100%'}
        </span>

        {surgeW > 0 && (
          <span className="badge badge-cut" style={{ padding: '2px 7px', fontSize: '0.64rem' }}>
            <Zap size={10} /> +{(surgeW / 1000).toFixed(1)}kW SURGE
          </span>
        )}
        {cutCount > 0 && (
          <span className="badge badge-cut" style={{ padding: '2px 7px', fontSize: '0.64rem' }}>
            <AlertTriangle size={10} /> {cutCount} SHED
          </span>
        )}
        {cutCount === 0 && warnCount > 0 && (
          <span className="badge badge-warning" style={{ padding: '2px 7px', fontSize: '0.64rem' }}>
            <AlertTriangle size={10} /> {warnCount} WARN
          </span>
        )}
      </div>

      {/* Right: Wallet, Notifications, Theme */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
        <div
          className="mono"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '4px 9px',
            borderRadius: 999,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            fontSize: '0.74rem',
            fontWeight: 700,
            color: 'var(--status-on)',
          }}
        >
          <Wallet size={12} />
          <span>{(activeHome?.walletBalance || 0).toFixed(1)}</span>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
            {activeHome?.currency || 'TND'}
          </span>
        </div>

        <button
          onClick={onOpenNotifications}
          className="btn-icon"
          style={{
            position: 'relative',
            width: 32,
            height: 32,
            borderRadius: 999,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
          }}
          title="Notifications"
        >
          <Bell size={14} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -3,
                right: -3,
                minWidth: 15,
                height: 15,
                borderRadius: '50%',
                background: 'var(--status-cut)',
                color: '#fff',
                fontSize: '0.58rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px solid var(--bg-secondary)',
              }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <button
          onClick={toggleTheme}
          className="btn-icon"
          style={{
            width: 32,
            height: 32,
            borderRadius: 999,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            color: isDark ? '#fbbf24' : 'var(--accent-cyan)',
          }}
          title={isDark ? 'Switch to Daylight Mode' : 'Switch to Obsidian Mode'}
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteHome)}
        title="Delete Property"
        message={
          pendingDeleteHome
            ? `Delete "${pendingDeleteHome.name}" and all its battery packs and zones?`
            : ''
        }
        confirmLabel="Delete Property"
        onCancel={() => setPendingDeleteHome(null)}
        onConfirm={() => {
          if (pendingDeleteHome) {
            void deleteHome(pendingDeleteHome.id);
          }
          setPendingDeleteHome(null);
        }}
      />
    </header>
  );
}
