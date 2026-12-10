import { useState, useEffect } from 'react';
import { BatteryCharging, X, Shield, Check } from 'lucide-react';
import type { BatteryPack, BatteryRole } from '../types';
import { useEscapeKey } from '../hooks/useEscapeKey';

const PRESETS = [
  { name: 'Tesla Powerwall 2', capacity: 13.5, chemistry: 'LFP (Lithium Iron Phosphate)' },
  { name: 'BYD Battery-Box Premium', capacity: 10.2, chemistry: 'LFP (Lithium Iron Phosphate)' },
  { name: 'Enphase IQ Battery 5P', capacity: 5.0, chemistry: 'LFP (Lithium Iron Phosphate)' },
  { name: 'SolarEdge Energy Bank', capacity: 9.7, chemistry: 'LFP (Lithium Iron Phosphate)' },
];

const DEFAULT_BATTERY_DESCRIPTION =
  '10-Year estimated lifespan (~3,650–4,000 daily solar cycles at 80% DoD). Standard daily cycling retains ≥70% capacity over 10 years with automated BMS protection.';
const TODAY_YYYY_MM_DD = new Date().toISOString().split('T')[0];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<BatteryPack>) => void;
  editingBattery?: BatteryPack | null;
  currentTotalCapacity?: number;
  defaultName?: string;
}

export default function BatteryModal({
  isOpen,
  onClose,
  onSave,
  editingBattery = null,
  currentTotalCapacity = 15,
  defaultName = 'Storage Expansion Pack',
}: Props) {
  const [name, setName] = useState(editingBattery?.name || defaultName);
  const [role, setRole] = useState<BatteryRole>(editingBattery?.role || 'buffer');
  const [capacity, setCapacity] = useState(editingBattery?.capacity || 5.0);
  const [chemistry, setChemistry] = useState(editingBattery?.chemistry || 'LFP (Lithium Iron Phosphate)');
  const [installDate, setInstallDate] = useState(editingBattery?.installDate || TODAY_YYYY_MM_DD);
  const [lifespanYears, setLifespanYears] = useState(editingBattery?.lifespanYears || 10);
  const [description, setDescription] = useState(editingBattery?.description || DEFAULT_BATTERY_DESCRIPTION);

  useEffect(() => {
    if (isOpen) {
      setName(editingBattery?.name || defaultName);
      setRole(editingBattery?.role || 'buffer');
      setCapacity(editingBattery?.capacity || 5.0);
      setChemistry(editingBattery?.chemistry || 'LFP (Lithium Iron Phosphate)');
      setInstallDate(editingBattery?.installDate || TODAY_YYYY_MM_DD);
      setLifespanYears(editingBattery?.lifespanYears || 10);
      setDescription(editingBattery?.description || DEFAULT_BATTERY_DESCRIPTION);
    }
  }, [isOpen, editingBattery, defaultName]);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      role,
      capacity: Number(capacity),
      chemistry,
      installDate,
      lifespanYears: Number(lifespanYears) || 10,
      description: description.trim(),
    });
    onClose();
  };

  const handleApplyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setCapacity(p.capacity);
    setChemistry(p.chemistry);
    setLifespanYears(10);
    setDescription(
      `10-Year estimated lifespan (~3,650–4,000 cycles at 80% DoD). ${p.name} with ${p.chemistry} chemistry and automated BMS cell balancing.`
    );
  };

  const capNum = Number(capacity) || 0;
  const newTotal = editingBattery
    ? (currentTotalCapacity - editingBattery.capacity + capNum).toFixed(1)
    : (currentTotalCapacity + capNum).toFixed(1);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={editingBattery ? 'Edit Battery Pack' : 'Add Battery Pack'}
      onClick={onClose}
      style={{ zIndex: 1000 }}
    >
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 540, padding: '24px 28px', animation: 'scaleUp 0.18s ease' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                boxShadow: '0 3px 12px var(--accent-cyan-glow)',
              }}
            >
              <BatteryCharging size={22} strokeWidth={2.4} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                {editingBattery ? 'Edit Battery Pack' : 'Add New Battery Pack'}
              </h3>
              <p style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                Modular storage expansion · 10-Year estimated lifespan rating
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon" style={{ borderRadius: 8 }}>
            <X size={18} />
          </button>
        </div>

        {/* Quick Presets */}
        {!editingBattery && (
          <div style={{ marginBottom: 16 }}>
            <div
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                color: 'var(--text-dim)',
                textTransform: 'uppercase',
                marginBottom: 6,
                letterSpacing: '0.04em',
              }}
            >
              Quick Presets
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {PRESETS.map((p, i) => (
                <button
                  id={i === 0 ? 'preset-tesla' : `preset-${i}`}
                  key={p.name}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: name === p.name ? 'var(--accent-cyan-subtle)' : 'var(--bg-tertiary)',
                    border: `1px solid ${name === p.name ? 'var(--accent-cyan)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: name === p.name ? 'var(--accent-cyan)' : 'var(--text-main)',
                    textAlign: 'left',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.72rem',
                      color: 'var(--accent-cyan)',
                      flexShrink: 0,
                      marginLeft: 4,
                    }}
                  >
                    {p.capacity} kWh
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Battery Pack Model / Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Tesla Powerwall 2"
                value={name}
                onChange={e => setName(e.target.value)}
                className="form-input"
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Pack Role</label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as BatteryRole)}
                className="form-select"
              >
                <option value="primary">Primary (B1 Zones)</option>
                <option value="buffer">Buffer (B2 / P2P)</option>
                <option value="expansion">Expansion</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">
                <span>Capacity:</span>
                <span className="mono" style={{ color: 'var(--accent-cyan)' }}>kWh</span>
              </label>
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.1"
                required
                value={capacity}
                onChange={e => setCapacity(Math.max(0.1, Number(e.target.value)))}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Chemistry:</span>
              </label>
              <select
                value={chemistry}
                onChange={e => setChemistry(e.target.value)}
                className="form-select"
              >
                <option value="LFP (Lithium Iron Phosphate)">LFP (10+ Yr Life · Safest)</option>
                <option value="NMC (Nickel Manganese Cobalt)">NMC (High Density)</option>
                <option value="Sodium-Ion">Sodium-Ion (Deep Cycle)</option>
                <option value="Solid State Li-Metal">Solid State (High Endurance)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Installation Date</label>
              <input
                type="date"
                value={installDate}
                onChange={e => setInstallDate(e.target.value)}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Estimated Lifespan:</span>
                <span className="mono" style={{ color: 'var(--status-on)' }}>10 Years</span>
              </label>
              <div
                style={{
                  height: 40,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--status-on-bg)',
                  border: '1px solid var(--status-on-border)',
                  color: 'var(--status-on)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                }}
              >
                <Shield size={16} />
                <span>10 Years (~4,000 Cycles)</span>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label
              className="form-label"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span>Battery Description & Lifespan Details:</span>
              <span style={{ fontSize: '0.68rem', color: 'var(--status-on)', fontWeight: 600 }}>
                10-Year Life Warranty Rating
              </span>
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="form-input"
              style={{ resize: 'vertical', fontSize: '0.82rem', lineHeight: 1.45 }}
              placeholder="Description of the battery, chemistry, cell quality and 10-year lifespan..."
            />
          </div>

          <div
            style={{
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>
                System Impact
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)', marginTop: 2 }}>
                Total Bank: <strong style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>{newTotal} kWh</strong>
              </div>
            </div>
            <div
              style={{
                background: 'var(--accent-cyan-subtle)',
                border: '1px solid var(--accent-cyan-glow)',
                padding: '4px 10px',
                borderRadius: 20,
                fontSize: '0.74rem',
                fontWeight: 700,
                color: 'var(--accent-cyan)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              +{capNum.toFixed(1)} kWh
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>
              Cancel
            </button>
            <button id="btn-save-battery" type="submit" className="btn btn-primary" style={{ flex: 2, justifyContent: 'center', gap: 7 }}>
              <Check size={16} />
              {editingBattery ? 'Save Changes' : 'Install Battery Pack'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
