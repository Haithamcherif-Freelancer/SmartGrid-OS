import { useState } from 'react';
import {
  BatteryCharging,
  Plus,
  Shield,
  Clock,
  Edit3,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import type { BatteryPack, GridTelemetry, Home } from '../types';
import BatteryModal from './BatteryModal';
import ConfirmModal from './ConfirmModal';

interface Props {
  home: Home | undefined;
  telemetry: GridTelemetry | null;
}

export default function BatteryBankManager({ home, telemetry }: Props) {
  const { addBattery, updateBattery, deleteBattery } = useGridStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBattery, setEditingBattery] = useState<BatteryPack | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BatteryPack | null>(null);

  if (!home) return null;

  const batteries = home.batteries || [];
  const totalCapacity = Number(home.capacity) || batteries.reduce((s, b) => s + Number(b.capacity || 0), 0);
  const liveNetKw = (telemetry?.netPowerW ?? 0) / 1000;

  const handleOpenAdd = () => {
    setEditingBattery(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (bat: BatteryPack) => {
    setEditingBattery(bat);
    setIsModalOpen(true);
  };

  const handleSave = (batteryData: Partial<BatteryPack>) => {
    if (editingBattery) {
      void updateBattery(home.id, editingBattery.id, batteryData);
    } else {
      void addBattery(home.id, batteryData);
    }
  };

  const handleDelete = (bat: BatteryPack) => {
    setPendingDelete(bat);
  };

  const computeLifespanStats = (bat: BatteryPack) => {
    const install = bat.installDate ? new Date(bat.installDate) : new Date(2024, 0, 1);
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - install.getTime());
    const yearsElapsed = Math.min(10, Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 365.25)));
    const totalLife = bat.lifespanYears || 10;
    const remainingYears = Math.max(0, totalLife - yearsElapsed);
    const elapsedPercent = Math.min(100, Math.max(0, (yearsElapsed / totalLife) * 100));

    return {
      remainingYears: remainingYears.toFixed(1),
      elapsedPercent,
      installDateStr: bat.installDate || '2024-03-10',
    };
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Card Header */}
      <div className="card-cad-header">
        <div>
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BatteryCharging size={20} color="var(--accent-cyan)" />
            STORAGE BATTERY BANK & LIFECYCLE
          </h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Modular dual-role expansion · 10-Year estimated lifespan rating · BMS voltage & thermal telemetry
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="card-cad-tag">STORAGE B-100</span>
          <button
            id="btn-add-battery"
            onClick={handleOpenAdd}
            className="btn btn-primary btn-sm"
            style={{
              gap: 6,
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
              color: '#fff',
              boxShadow: '0 2px 10px var(--accent-cyan-glow)',
            }}
          >
            <Plus size={14} /> Add Battery
          </button>
        </div>
      </div>

      {/* 10-Year Lifespan Banner */}
      <div
        style={{
          background: 'var(--status-on-bg)',
          border: '1px solid var(--status-on-border)',
          borderRadius: 'var(--radius-md)',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--status-on)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: '0 2px 10px var(--status-on-glow)',
              flexShrink: 0,
            }}
          >
            <Shield size={20} />
          </div>
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: '0.92rem',
                color: 'var(--text-main)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span>10-YEAR ESTIMATED LIFESPAN RATING</span>
              <span
                style={{
                  fontSize: '0.66rem',
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: 'var(--status-on)',
                  color: '#fff',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                }}
              >
                ~3,650–4,000 CYCLES
              </span>
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2, maxWidth: 680 }}>
              All battery units are engineered for a standard <strong>10-year operational life</strong>.
              Primary (B1) packs feed Priority 1–4 zones; Buffer (B2) packs automatically support B1 and hold P2P export surplus.
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '8px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: '0.62rem', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Storage Bank
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.15rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
              {totalCapacity.toFixed(1)} kWh
            </div>
          </div>
          <div style={{ height: 26, width: 1, background: 'var(--border-subtle)' }} />
          <div>
            <div style={{ fontSize: '0.62rem', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Units Installed
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.15rem', fontWeight: 800, color: 'var(--status-on)' }}>
              {batteries.length} Pack{batteries.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Installed Battery Packs Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: 14,
        }}
      >
        {batteries.length === 0 && (
          <div
            style={{
              gridColumn: '1 / -1',
              padding: '24px 16px',
              border: '1px dashed var(--border-color)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-muted)',
              textAlign: 'center',
            }}
          >
            No battery packs are installed. Add a battery to restore storage capacity.
          </div>
        )}
        {batteries.map((bat, idx) => {
          const stats = computeLifespanStats(bat);
          const cap = Number(bat.capacity) || 0;
          const lvl = Number(bat.level) || 0;
          const sharePct = totalCapacity > 0 ? ((cap / totalCapacity) * 100).toFixed(0) : '100';
          const statusLabel =
            bat.status ||
            (liveNetKw > 0.05 && lvl < (home.maxCharge ?? 95)
              ? 'CHARGING'
              : liveNetKw < -0.05 && lvl > 0
                ? 'DISCHARGING'
                : 'STANDBY');

          const statusColor =
            statusLabel === 'CHARGING'
              ? 'var(--status-on)'
              : statusLabel === 'BALANCING'
                ? 'var(--accent-cyan)'
                : statusLabel === 'DISCHARGING'
                  ? 'var(--status-warning)'
                  : 'var(--text-dim)';

          return (
            <div
              key={bat.id}
              style={{
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border-color)',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              {/* Card Top */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: bat.role === 'primary' ? 'var(--accent-cyan)' : 'var(--accent-violet)',
                      flexShrink: 0,
                    }}
                  >
                    <BatteryCharging size={18} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--text-main)' }}>
                      {bat.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        color: 'var(--text-dim)',
                        display: 'flex',
                        gap: 6,
                        alignItems: 'center',
                        marginTop: 2,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          fontSize: '0.64rem',
                          padding: '1px 6px',
                          borderRadius: 4,
                          background: bat.role === 'primary' ? 'var(--accent-cyan-subtle)' : 'rgba(167,139,250,0.14)',
                          color: bat.role === 'primary' ? 'var(--accent-cyan)' : 'var(--accent-violet)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {bat.role || (idx === 0 ? 'primary' : 'buffer')}
                      </span>
                      <span>•</span>
                      <span>{bat.chemistry || 'LFP'}</span>
                    </div>
                  </div>
                </div>

                {/* Capacity Pill */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                    {cap.toFixed(1)} kWh
                  </div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                    {sharePct}% of total bank
                  </div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                    {((cap * lvl) / 100).toFixed(1)} kWh stored · {Math.round(lvl)}%
                  </div>
                  <div
                    style={{
                      width: 100,
                      height: 4,
                      marginTop: 4,
                      marginLeft: 'auto',
                      borderRadius: 4,
                      background: 'var(--bg-secondary)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, Math.max(0, lvl))}%`,
                        height: '100%',
                        background: bat.role === 'primary' ? 'var(--accent-cyan)' : 'var(--accent-violet)',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: '0.62rem',
                      color: statusColor,
                      fontWeight: 700,
                      marginTop: 3,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {statusLabel}
                    {bat.voltageV ? ` · ${bat.voltageV}V` : ''}
                  </div>
                </div>
              </div>

              {/* 10-Year Lifespan Progress Meter */}
              <div
                style={{
                  background: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} color="var(--status-on)" />
                    10-Year Lifecycle Progression:
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--status-on)' }}>
                    {stats.remainingYears} Years Left ({100 - Math.round(stats.elapsedPercent)}%)
                  </span>
                </div>

                <div
                  style={{
                    height: 7,
                    borderRadius: 6,
                    background: 'var(--bg-tertiary)',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${100 - stats.elapsedPercent}%`,
                      borderRadius: 6,
                      background: 'linear-gradient(90deg, var(--status-on), var(--accent-cyan))',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.66rem',
                    color: 'var(--text-dim)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <span>Installed: {stats.installDateStr}</span>
                  <span>
                    SoH {bat.healthSoH ?? 98}% · {bat.cyclesCount ?? 0} cycles
                  </span>
                </div>
              </div>

              {/* Description Box */}
              <div
                style={{
                  background: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '9px 12px',
                  border: '1px dashed var(--border-color)',
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.45,
                }}
              >
                <div
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--text-dim)',
                    marginBottom: 3,
                  }}
                >
                  Battery Description
                </div>
                {bat.description ||
                  '10-Year rated design life (~3,650–4,000 cycles at 80% DoD). Prismatic LFP cells with intelligent automated BMS balancing.'}
              </div>

              {/* Bottom Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 'auto',
                  paddingTop: 4,
                }}
              >
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--status-on)',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <CheckCircle2 size={12} />
                  Operational · BMS Balanced
                  {bat.tempC ? ` · ${bat.tempC}°C` : ''}
                </span>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => handleOpenEdit(bat)}
                    className="btn btn-secondary btn-sm"
                    style={{ gap: 4, padding: '4px 8px', fontSize: '0.74rem' }}
                    title="Edit Battery Pack"
                  >
                    <Edit3 size={12} /> Edit
                  </button>

                  <button
                    onClick={() => handleDelete(bat)}
                    className="btn btn-secondary btn-sm"
                    style={{
                      gap: 4,
                      padding: '4px 8px',
                      fontSize: '0.74rem',
                      color: 'var(--status-cut)',
                      borderColor: 'var(--status-cut-border)',
                    }}
                    title="Decommission Battery Pack"
                    aria-label={`Remove ${bat.name}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <BatteryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        editingBattery={editingBattery}
        currentTotalCapacity={totalCapacity}
        defaultName={`Storage Pack #${batteries.length + 1}`}
      />

      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="Decommission Battery Pack"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.name}" (${pendingDelete.capacity} kWh) from the storage bank?`
            : ''
        }
        confirmLabel="Remove Pack"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteBattery(home.id, pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
