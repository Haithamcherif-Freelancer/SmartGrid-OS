import { useState } from 'react';
import { Home, X, Plus } from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import { useEscapeKey } from '../hooks/useEscapeKey';

const PRESETS = [
  { name: 'Sidi Bou Said Eco Haven', capacity: 20.0, solarKwp: 8.0, level: 75, reserve: 30 },
  { name: 'Gammarth Coastal Villa', capacity: 15.0, solarKwp: 6.5, level: 80, reserve: 25 },
  { name: 'Ain Draham Mountain Retreat', capacity: 25.0, solarKwp: 9.0, level: 65, reserve: 40 },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewHomeModal({ isOpen, onClose }: Props) {
  const { createHome } = useGridStore();
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(15.0);
  const [solarKwp, setSolarKwp] = useState(6.5);
  const [level, setLevel] = useState(80);
  const [reserve, setReserve] = useState(30);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleApplyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setCapacity(p.capacity);
    setSolarKwp(p.solarKwp);
    setLevel(p.level);
    setReserve(p.reserve);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await createHome({
        name: name.trim(),
        capacity: Number(capacity),
        solarKwp: Number(solarKwp),
        level: Number(level),
        reserve: Number(reserve),
        sellPrice: 0.45,
        gridPrice: 0.28,
        currency: 'TND',
      });
      setName('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Register New Smart Property"
      onClick={onClose}
    >
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ padding: 28, maxWidth: 540 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Home size={22} color="var(--accent-cyan)" />
              Register New Smart Property
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Independent dual-battery bank, priority zones & marketplace contract
            </span>
          </div>

          <button onClick={onClose} className="btn-icon">
            <X size={20} />
          </button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: 6 }}>
            Quick Architectural Templates:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {PRESETS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(p)}
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'space-between', padding: '6px 12px', fontSize: '0.8rem' }}
              >
                <strong>{p.name}</strong>
                <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                  {p.capacity} kWh / {p.solarKwp} kWp
                </span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Property Name / Label:</label>
            <input
              type="text"
              required
              placeholder="e.g. Villa Carthage Guest House"
              value={name}
              onChange={e => setName(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">
                <span>Battery Capacity:</span>
                <span className="mono">kWh</span>
              </label>
              <input
                type="number"
                min="2"
                max="200"
                step="0.5"
                required
                value={capacity}
                onChange={e => setCapacity(Number(e.target.value))}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Solar Array Peak:</span>
                <span className="mono">kWp</span>
              </label>
              <input
                type="number"
                min="0.5"
                max="50"
                step="0.5"
                required
                value={solarKwp}
                onChange={e => setSolarKwp(Number(e.target.value))}
                className="form-input mono"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">
                <span>Initial Battery Level:</span>
                <span className="mono">%</span>
              </label>
              <input
                type="number"
                min="0"
                max="90"
                step="1"
                required
                value={level}
                onChange={e => setLevel(Number(e.target.value))}
                className="form-input mono"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                <span>Reserve Guard:</span>
                <span className="mono">%</span>
              </label>
              <input
                type="number"
                min="10"
                max="60"
                step="1"
                required
                value={reserve}
                onChange={e => setReserve(Number(e.target.value))}
                className="form-input mono"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              <Plus size={16} />
              <span>{isSubmitting ? 'Creating...' : 'Create Property'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
