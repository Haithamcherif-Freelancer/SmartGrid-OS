import { useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  ShieldCheck,
  Power,
  Zap,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import type { CalculationsSummary, Device, ZoneSummary } from '../types';
import DeviceModal from './DeviceModal';
import ConfirmModal from './ConfirmModal';

const STATE_CONFIG = {
  ON: {
    label: 'ACTIVE',
    icon: CheckCircle2,
    badgeClass: 'badge-on',
    accent: 'var(--status-on)',
    glow: 'var(--status-on-glow)',
    bg: 'var(--status-on-bg)',
    border: 'var(--status-on-border)',
  },
  WARNING: {
    label: 'PRE-SHED WARNING',
    icon: AlertTriangle,
    badgeClass: 'badge-warning',
    accent: 'var(--status-warning)',
    glow: 'var(--status-warning-glow)',
    bg: 'var(--status-warning-bg)',
    border: 'var(--status-warning-border)',
  },
  CUT: {
    label: 'POWER CUT',
    icon: Power,
    badgeClass: 'badge-cut',
    accent: 'var(--status-cut)',
    glow: 'var(--status-cut-glow)',
    bg: 'var(--status-cut-bg)',
    border: 'var(--status-cut-border)',
  },
};

interface Props {
  homeId: string;
  calculations: CalculationsSummary;
  periodLabel: string;
}

export default function ZonesManager({ homeId, calculations, periodLabel }: Props) {
  const { addZone, updateZone, deleteZone, addDevice, updateDevice, deleteDevice } = useGridStore();
  const [editingDevice, setEditingDevice] = useState<{ zoneId: string; device: Device } | null>(null);
  const [activeZoneForNewDevice, setActiveZoneForNewDevice] = useState<ZoneSummary | null>(null);
  const [collapsedZones, setCollapsedZones] = useState<Record<string, boolean>>({});
  const [newZoneModalOpen, setNewZoneModalOpen] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneCutOff, setNewZoneCutOff] = useState(35);
  const [newZoneRestore, setNewZoneRestore] = useState(45);
  const [pendingDeleteZone, setPendingDeleteZone] = useState<ZoneSummary | null>(null);

  const { zonesSummary, currency, currentLevel } = calculations;

  const toggle = (id: string) => setCollapsedZones(prev => ({ ...prev, [id]: !prev[id] }));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    void addZone(homeId, {
      name: newZoneName.trim(),
      cutOffPercent: Number(newZoneCutOff),
      restorePercent: Number(newZoneRestore),
    });
    setNewZoneName('');
    setNewZoneModalOpen(false);
  };

  const handleDeleteZone = (zone: ZoneSummary) => {
    if (zone.priority === 1) {
      useGridStore.setState({ lastError: 'Zone 1 is the vital circuit and cannot be deleted.' });
      return;
    }
    setPendingDeleteZone(zone);
  };

  const handleSaveDevice = (deviceData: Partial<Device>) => {
    if (editingDevice) {
      void updateDevice(homeId, editingDevice.zoneId, editingDevice.device.id, deviceData);
      setEditingDevice(null);
    } else if (activeZoneForNewDevice) {
      void addDevice(homeId, activeZoneForNewDevice.id, deviceData);
      setActiveZoneForNewDevice(null);
    }
  };

  const batteryBar = (pct: number) => `${Math.max(0, Math.min(100, pct))}%`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={22} color="var(--accent-cyan)" />
            ZONE LOAD CONTROLLER
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 3 }}>
            Configure priority load-shedding thresholds and manage appliance loads per zone
          </p>
        </div>

        {/* Battery mini bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            padding: '8px 14px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
            BATTERY: <span style={{ color: 'var(--accent-cyan)', fontSize: '1rem' }}>{currentLevel.toFixed(0)}%</span>
          </div>
          <div style={{ width: 140, height: 8, borderRadius: 99, background: 'var(--border-subtle)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: batteryBar(currentLevel),
                background:
                  currentLevel < 25 ? 'var(--status-cut)' : currentLevel < 45 ? 'var(--status-warning)' : 'var(--status-on)',
                borderRadius: 99,
                transition: 'width 0.4s ease',
              }}
            />
          </div>
          <button onClick={() => setNewZoneModalOpen(true)} className="btn btn-primary btn-sm">
            <Plus size={14} /> Add Zone
          </button>
        </div>
      </div>

      {/* Zone Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {zonesSummary.map(zone => {
          const cfg = STATE_CONFIG[zone.state] || STATE_CONFIG.ON;
          const Icon = cfg.icon;
          const collapsed = collapsedZones[zone.id];
          const isVital = zone.priority === 1;

          return (
            <div
              key={zone.id}
              style={{
                borderRadius: 'var(--radius-lg)',
                border: `2px solid ${cfg.border}`,
                background: 'var(--bg-card)',
                boxShadow: `0 4px 20px ${cfg.glow}, var(--shadow-sm)`,
                overflow: 'hidden',
                transition: 'box-shadow 0.25s',
              }}
            >
              {/* Zone Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '14px 18px',
                  background: zone.isCut ? cfg.bg : 'var(--bg-card)',
                  borderBottom: `1px solid ${cfg.border}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <button
                    onClick={() => toggle(zone.id)}
                    className="btn-icon"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-subtle)',
                      flexShrink: 0,
                    }}
                  >
                    {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </button>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: cfg.accent,
                          boxShadow: `0 0 8px ${cfg.glow}`,
                          flexShrink: 0,
                        }}
                      />

                      <span
                        style={{
                          fontFamily: 'var(--font-heading)',
                          fontWeight: 800,
                          fontSize: '1.1rem',
                          color: 'var(--text-main)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {zone.name}
                      </span>

                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 4,
                          background: isVital ? 'var(--status-on-bg)' : 'var(--bg-tertiary)',
                          border: '1px solid var(--border-color)',
                          color: isVital ? 'var(--status-on)' : 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isVital ? '🔒 VITAL (P1)' : `PRIORITY ${zone.priority}`}
                      </span>

                      <span className={`badge ${cfg.badgeClass}`} style={{ fontSize: '0.72rem', padding: '3px 10px', gap: 5 }}>
                        <Icon size={12} />
                        {cfg.label}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      {isVital
                        ? 'Protected circuit — never disconnected automatically'
                        : `Cut at ${zone.cutOffPercent}% · Restore at ${zone.restorePercent}% · Warning at ${zone.cutOffPercent + 10}%`}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0, flexWrap: 'wrap' }}>
                  <MetricPill
                    label="Active Load"
                    value={zone.isCut ? '— (cut)' : `${zone.totalKw.toFixed(2)} kW`}
                    color={zone.isCut ? 'var(--status-cut)' : 'var(--text-main)'}
                  />
                  <MetricPill label={`${periodLabel} Energy`} value={`${zone.periodKwh.toFixed(1)} kWh`} color="var(--accent-cyan)" />
                  <MetricPill label={`${periodLabel} Cost`} value={`${zone.periodCost.toFixed(2)} ${currency}`} color="var(--solar-gold)" />

                  {!isVital && (
                    <button
                      onClick={() => handleDeleteZone(zone)}
                      className="btn-icon"
                      title="Delete Zone"
                      style={{ color: 'var(--status-cut)', flexShrink: 0 }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>

              {/* Zone Body */}
              {!collapsed && (
                <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                      flexWrap: 'wrap',
                      background: 'var(--bg-tertiary)',
                      padding: '10px 16px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      Hysteresis Band:
                    </span>

                    {isVital ? (
                      <span style={{ fontSize: '0.82rem', color: 'var(--status-on)', fontWeight: 700 }}>
                        <ShieldCheck size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        Protected — Cut-off locked at 0% (always ON)
                      </span>
                    ) : (
                      <>
                        <ThresholdInput
                          label="Cut-off"
                          value={zone.cutOffPercent}
                          min={5}
                          max={90}
                          onChange={v => void updateZone(homeId, zone.id, { cutOffPercent: v })}
                          color="var(--status-cut)"
                          suffix="%"
                        />
                        <ThresholdInput
                          label="Restore"
                          value={zone.restorePercent}
                          min={zone.cutOffPercent + 1}
                          max={95}
                          onChange={v => void updateZone(homeId, zone.id, { restorePercent: v })}
                          color="var(--status-on)"
                          suffix="%"
                        />
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-dim)', fontStyle: 'italic' }}>
                          (Warning triggers at {zone.cutOffPercent + 10}%)
                        </span>
                      </>
                    )}

                    <div style={{ marginLeft: 'auto' }}>
                      <button onClick={() => setActiveZoneForNewDevice(zone)} className="btn btn-primary btn-sm" style={{ gap: 5 }}>
                        <Plus size={13} /> Add Appliance
                      </button>
                    </div>
                  </div>

                  {/* Devices table */}
                  {zone.devicesBreakdown?.length > 0 ? (
                    <div style={{ overflowX: 'auto', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                        <thead>
                          <tr
                            style={{
                              background: 'var(--bg-tertiary)',
                              borderBottom: '1px solid var(--border-color)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {['Appliance', 'Power (W)', 'Qty', 'h/day', 'Total Load', 'Energy', 'Cost', ''].map((h, i) => (
                              <th key={i} style={{ padding: '8px 12px', fontWeight: 700, whiteSpace: 'nowrap', textAlign: i === 7 ? 'right' : 'left' }}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {zone.devicesBreakdown.map(dev => (
                            <tr
                              key={dev.id}
                              style={{
                                borderBottom: '1px solid var(--border-subtle)',
                                opacity: zone.isCut ? 0.6 : 1,
                                transition: 'background 0.15s',
                              }}
                              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-tertiary)')}
                              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                            >
                              <td style={{ padding: '10px 12px', fontWeight: 600 }}>{dev.name}</td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                                {dev.watts}
                              </td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                                {dev.quantity}×
                              </td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                                {dev.hoursPerDay} h
                              </td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                                {dev.totalWatts} W
                              </td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                                {dev.periodKwh.toFixed(2)} kWh
                              </td>
                              <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--solar-gold)' }}>
                                {dev.periodCost.toFixed(2)} {currency}
                              </td>
                              <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                                  <button
                                    onClick={() => setEditingDevice({ zoneId: zone.id, device: dev })}
                                    className="btn-icon"
                                    title="Edit"
                                    style={{ width: 28, height: 28, borderRadius: 6 }}
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    onClick={() => void deleteDevice(homeId, zone.id, dev.id)}
                                    className="btn-icon"
                                    title="Delete"
                                    style={{ width: 28, height: 28, borderRadius: 6, color: 'var(--status-cut)' }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ borderTop: '2px solid var(--border-color)', background: 'var(--bg-tertiary)' }}>
                            <td colSpan={5} style={{ padding: '8px 12px', fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                              Zone Subtotal ({zone.devicesBreakdown.length} appliances{zone.isCut ? ' — POWER CUT' : ''})
                            </td>
                            <td style={{ padding: '8px 12px', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                              {zone.periodKwh.toFixed(2)} kWh
                            </td>
                            <td style={{ padding: '8px 12px', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--solar-gold)' }}>
                              {zone.periodCost.toFixed(2)} {currency}
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '20px',
                        textAlign: 'center',
                        color: 'var(--text-dim)',
                        background: 'var(--bg-tertiary)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--border-color)',
                        fontSize: '0.84rem',
                      }}
                    >
                      <Zap size={20} style={{ marginBottom: 6, opacity: 0.4 }} />
                      <div>No appliances in this zone yet.</div>
                      <button onClick={() => setActiveZoneForNewDevice(zone)} className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>
                        <Plus size={13} /> Add First Appliance
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* New Zone Modal */}
      {newZoneModalOpen && (
        <div className="modal-overlay" onClick={() => setNewZoneModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ padding: 28, maxWidth: 460 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Plus size={18} color="var(--accent-cyan)" /> Create New Zone
              </h3>
              <button onClick={() => setNewZoneModalOpen(false)} className="btn-icon">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Zone Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Garden Lighting & Pool Pump"
                  value={newZoneName}
                  onChange={e => setNewZoneName(e.target.value)}
                  className="form-input"
                  autoFocus
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" style={{ color: 'var(--status-cut)' }}>Cut-off Battery %</label>
                  <input
                    type="number"
                    min={10}
                    max={90}
                    required
                    value={newZoneCutOff}
                    onChange={e => setNewZoneCutOff(Number(e.target.value))}
                    className="form-input mono"
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Zone cuts at this level</span>
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ color: 'var(--status-on)' }}>Restore Battery %</label>
                  <input
                    type="number"
                    min={Number(newZoneCutOff) + 1}
                    max={95}
                    required
                    value={newZoneRestore}
                    onChange={e => setNewZoneRestore(Number(e.target.value))}
                    className="form-input mono"
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Zone restores above this</span>
                </div>
              </div>

              <div style={{ padding: '10px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                ⚡ Warning will trigger at <strong>{Number(newZoneCutOff) + 10}%</strong> (10% above cut-off)
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button type="button" onClick={() => setNewZoneModalOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Zone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Device Modal */}
      <DeviceModal
        isOpen={Boolean(editingDevice || activeZoneForNewDevice)}
        onClose={() => {
          setEditingDevice(null);
          setActiveZoneForNewDevice(null);
        }}
        onSave={handleSaveDevice}
        zoneName={
          editingDevice
            ? zonesSummary.find(z => z.id === editingDevice.zoneId)?.name
            : activeZoneForNewDevice?.name
        }
        initialDevice={editingDevice?.device}
      />

      <ConfirmModal
        isOpen={Boolean(pendingDeleteZone)}
        title="Delete Zone"
        message={
          pendingDeleteZone
            ? `Delete zone "${pendingDeleteZone.name}"? All its appliances will be removed.`
            : ''
        }
        confirmLabel="Delete Zone"
        onCancel={() => setPendingDeleteZone(null)}
        onConfirm={() => {
          if (pendingDeleteZone) {
            void deleteZone(homeId, pendingDeleteZone.id);
          }
          setPendingDeleteZone(null);
        }}
      />
    </div>
  );
}

function MetricPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ textAlign: 'right', minWidth: 70 }}>
      <div
        style={{
          fontSize: '0.62rem',
          color: 'var(--text-dim)',
          textTransform: 'uppercase',
          fontWeight: 700,
          letterSpacing: '0.05em',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: 800, color, whiteSpace: 'nowrap' }}>
        {value}
      </div>
    </div>
  );
}

function ThresholdInput({
  label,
  value,
  min,
  max,
  onChange,
  color,
  suffix,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  color: string;
  suffix: string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600, whiteSpace: 'nowrap' }}>{label}:</span>
      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="form-input mono"
        style={{ width: 66, padding: '4px 8px', fontSize: '0.84rem', textAlign: 'center' }}
      />
      <span style={{ fontWeight: 700, color, fontSize: '0.82rem' }}>{suffix}</span>
    </div>
  );
}
