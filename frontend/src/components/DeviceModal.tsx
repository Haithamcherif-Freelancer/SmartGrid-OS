import { useState, useEffect } from 'react';
import { X, Plus, Edit2, Zap } from 'lucide-react';
import type { Device } from '../types';
import { useEscapeKey } from '../hooks/useEscapeKey';

const DEVICE_PRESETS = [
  { name: 'A++ Refrigerator', watts: 180, quantity: 1, hoursPerDay: 12 },
  { name: 'Inverter Air Conditioner', watts: 1400, quantity: 1, hoursPerDay: 6 },
  { name: 'Water Heater Booster', watts: 1500, quantity: 1, hoursPerDay: 2 },
  { name: 'Smart Router & Gateway', watts: 35, quantity: 2, hoursPerDay: 24 },
  { name: 'Workstation PC & Screens', watts: 280, quantity: 1, hoursPerDay: 8 },
  { name: 'EV Trickle Charger', watts: 2200, quantity: 1, hoursPerDay: 2 },
  { name: 'Induction Cooktop', watts: 1800, quantity: 1, hoursPerDay: 1.5 },
  { name: 'LED Room Lighting', watts: 15, quantity: 6, hoursPerDay: 6 },
  { name: 'Dishwasher Eco Cycle', watts: 1200, quantity: 1, hoursPerDay: 1.2 },
  { name: 'Security Alarm & Cameras', watts: 50, quantity: 1, hoursPerDay: 24 },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<Device>) => void;
  zoneName?: string;
  initialDevice?: Device | null;
}

export default function DeviceModal({ isOpen, onClose, onSave, zoneName, initialDevice = null }: Props) {
  const [name, setName] = useState(initialDevice?.name ?? '');
  const [watts, setWatts] = useState<number>(initialDevice?.watts ?? 100);
  const [quantity, setQuantity] = useState<number>(initialDevice?.quantity ?? 1);
  const [hoursPerDay, setHoursPerDay] = useState<number>(initialDevice?.hoursPerDay ?? 4);

  useEffect(() => {
    if (isOpen) {
      setName(initialDevice?.name ?? '');
      setWatts(initialDevice?.watts ?? 100);
      setQuantity(initialDevice?.quantity ?? 1);
      setHoursPerDay(initialDevice?.hoursPerDay ?? 4);
    }
  }, [isOpen, initialDevice]);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      watts: Number(watts),
      quantity: Number(quantity),
      hoursPerDay: Number(hoursPerDay),
    });
    onClose();
  };

  const handleApplyPreset = (preset: (typeof DEVICE_PRESETS)[number]) => {
    setName(preset.name);
    setWatts(preset.watts);
    setQuantity(preset.quantity);
    setHoursPerDay(preset.hoursPerDay);
  };

  const calculatedDailyKwh = ((watts * quantity * hoursPerDay) / 1000).toFixed(2);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={initialDevice ? 'Edit Electrical Device' : 'Add Device to Zone'}
      onClick={onClose}
    >
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={20} color="var(--accent-cyan)" />
              {initialDevice ? 'Edit Electrical Device' : 'Add Device to Zone'}
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Assigned Zone: <strong style={{ color: 'var(--accent-cyan)' }}>{zoneName}</strong>
            </span>
          </div>
          <button onClick={onClose} className="btn-icon">
            <X size={20} />
          </button>
        </div>

        {/* Quick Presets */}
        {!initialDevice && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: 8 }}>
              Quick Presets:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEVICE_PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                >
                  {p.name} ({p.watts}W)
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Device / Appliance Name:</label>
            <input
              type="text"
              required
              placeholder="e.g. Inverter Air Conditioner"
              value={name}
              onChange={e => setName(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">
                <span>Power:</span>
                <span className="mono" style={{ color: 'var(--accent-cyan)' }}>Watts (W)</span>
              </label>
              <input
                type="number"
                min="1"
                max="50000"
                required
                value={watts}
                onChange={e => setWatts(Number(e.target.value))}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Quantity:</span>
                <span className="mono">Units</span>
              </label>
              <input
                type="number"
                min="1"
                max="500"
                required
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Usage:</span>
                <span className="mono">Hours/Day</span>
              </label>
              <input
                type="number"
                min="0.1"
                max="24"
                step="0.1"
                required
                value={hoursPerDay}
                onChange={e => setHoursPerDay(Number(e.target.value))}
                className="form-input mono"
              />
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-primary)',
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}
          >
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Total Load: <strong>{watts * quantity} W</strong> ({((watts * quantity) / 1000).toFixed(2)} kW)
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', color: 'var(--status-on)', fontWeight: 700 }}>
              {calculatedDailyKwh} kWh / Day
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initialDevice ? <Edit2 size={16} /> : <Plus size={16} />}
              <span>{initialDevice ? 'Save Changes' : 'Add Device'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
