import { useState } from 'react';
import { Sliders, Calendar } from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import { addDaysToDateString, computeInclusiveDays, toDateInputValue } from '../utils/dateRange';
import type { Home } from '../types';

export type PeriodOption = 'day' | 'week' | 'month' | 'custom';

interface Props {
  home: Home | undefined;
  period: PeriodOption;
  setPeriod: (p: PeriodOption) => void;
  customDays: number;
  setCustomDays: (d: number) => void;
}

export default function BatteryInputs({ home, period, setPeriod, customDays, setCustomDays }: Props) {
  const { updateHomeSettings } = useGridStore();
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [startDate, setStartDate] = useState(() =>
    addDaysToDateString(toDateInputValue(new Date()), -(Math.max(1, customDays) - 1))
  );

  if (!home) return null;

  const updateCalendarRange = (nextStart: string, nextEnd: string) => {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    setCustomDays(computeInclusiveDays(nextStart, nextEnd));
  };

  const handleField = (field: keyof Home, rawVal: string) => {
    if (field === 'currency') {
      void updateHomeSettings(home.id, { currency: rawVal });
    } else {
      const num = Number(rawVal);
      if (Number.isFinite(num)) {
        void updateHomeSettings(home.id, { [field]: num });
      }
    }
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card-cad-header">
        <div>
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={20} color="var(--accent-cyan)" />
            SYSTEM PARAMETERS & TARIFFS
          </h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Microgrid capacity, hysteresis rules & economic settings
          </span>
        </div>
        <span className="card-cad-tag">CONFIG S-200</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        {/* Capacity */}
        <div className="form-group">
          <label className="form-label">
            <span>Battery Capacity:</span>
            <span className="mono" style={{ color: 'var(--accent-cyan)' }}>kWh</span>
          </label>
          <input
            type="number"
            min="1"
            max="200"
            step="0.5"
            value={home.capacity ?? 0}
            onChange={e => handleField('capacity', e.target.value)}
            className="form-input mono"
            disabled={!home.batteries?.length}
            readOnly
            title="Total bank capacity across installed modular packs"
          />
          <div
            style={{
              fontSize: '0.68rem',
              color: 'var(--text-dim)',
              marginTop: 4,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>{home.batteries?.length ?? 0} modular pack(s)</span>
            <span style={{ color: 'var(--status-on)', fontWeight: 700 }}>10-Yr Life Rating</span>
          </div>
        </div>

        {/* Max Charge % */}
        <div className="form-group">
          <label className="form-label">
            <span>Max Charge Cap:</span>
            <span className="mono" style={{ color: 'var(--status-warning)' }}>
              Never &gt; {home.maxCharge}%
            </span>
          </label>
          <input
            type="number"
            min="50"
            max="100"
            step="1"
            value={home.maxCharge ?? 95}
            onChange={e => handleField('maxCharge', e.target.value)}
            className="form-input mono"
          />
        </div>

        {/* Reserve % */}
        <div className="form-group">
          <label className="form-label">
            <span>Reserve % to Keep:</span>
            <span className="mono" style={{ color: 'var(--status-cut)' }}>
              Minimum {home.reserve}%
            </span>
          </label>
          <input
            type="number"
            min="0"
            max="80"
            step="1"
            value={home.reserve ?? 30}
            onChange={e => handleField('reserve', e.target.value)}
            className="form-input mono"
          />
        </div>

        {/* Utility Grid Price */}
        <div className="form-group">
          <label className="form-label">
            <span>Grid Tariff Price:</span>
            <span className="mono">{home.currency}/kWh</span>
          </label>
          <input
            type="number"
            min="0.01"
            max="50"
            step="0.01"
            value={home.gridPrice ?? 0.28}
            onChange={e => handleField('gridPrice', e.target.value)}
            className="form-input mono"
          />
        </div>

        {/* Marketplace Sell Price */}
        <div className="form-group">
          <label className="form-label">
            <span>Marketplace Sell Rate:</span>
            <span className="mono" style={{ color: 'var(--status-on)' }}>
              {home.currency}/kWh
            </span>
          </label>
          <input
            type="number"
            min="0.01"
            max="50"
            step="0.01"
            value={home.sellPrice ?? 0.45}
            onChange={e => handleField('sellPrice', e.target.value)}
            className="form-input mono"
          />
        </div>

        {/* Currency */}
        <div className="form-group">
          <label className="form-label">
            <span>Currency:</span>
          </label>
          <select
            value={home.currency || 'TND'}
            onChange={e => handleField('currency', e.target.value)}
            className="form-select"
          >
            <option value="TND">TND (Tunisian Dinar)</option>
            <option value="EUR">EUR (€)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>

        {/* Solar Panel kWp */}
        <div className="form-group">
          <label className="form-label">
            <span>Solar Panels Peak:</span>
            <span className="mono" style={{ color: '#f59e0b' }}>kWp</span>
          </label>
          <input
            type="number"
            min="0.5"
            max="50"
            step="0.1"
            value={home.solarKwp ?? 6.5}
            onChange={e => handleField('solarKwp', e.target.value)}
            className="form-input mono"
          />
        </div>

        {/* Daily Sun Hours */}
        <div className="form-group">
          <label className="form-label">
            <span>Average Sun Hours:</span>
            <span className="mono">Hours/Day</span>
          </label>
          <input
            type="number"
            min="1"
            max="14"
            step="0.1"
            value={home.sunHours ?? 5.8}
            onChange={e => handleField('sunHours', e.target.value)}
            className="form-input mono"
          />
        </div>
      </div>

      {/* Period Selection */}
      <div
        style={{
          marginTop: 6,
          paddingTop: 14,
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} color="var(--accent-cyan)" />
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Accounting Period:</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'day', label: 'Day (24h)' },
              { id: 'week', label: 'Week (7d)' },
              { id: 'month', label: 'Month (30d)' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map(p => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className="btn btn-sm"
              style={{
                background:
                  period === p.id
                    ? 'linear-gradient(135deg,var(--accent-cyan),var(--accent-blue))'
                    : 'var(--bg-tertiary)',
                color: period === p.id ? '#ffffff' : 'var(--text-main)',
                border: period === p.id ? 'none' : '1px solid var(--border-color)',
                fontWeight: 700,
                boxShadow: period === p.id ? '0 2px 8px var(--accent-cyan-glow)' : 'none',
              }}
            >
              {p.label}
            </button>
          ))}

          {period === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginLeft: 6 }}>
              <input
                type="date"
                aria-label="Custom period start date"
                value={startDate}
                max={endDate}
                onChange={e => {
                  const val = e.target.value;
                  if (!val) return;
                  updateCalendarRange(val, val > endDate ? val : endDate);
                }}
                className="form-input mono"
                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>→</span>
              <input
                type="date"
                aria-label="Custom period end date"
                value={endDate}
                min={startDate}
                onChange={e => {
                  const val = e.target.value;
                  if (!val) return;
                  updateCalendarRange(val < startDate ? val : startDate, val);
                }}
                className="form-input mono"
                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
              />
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--accent-cyan)', fontWeight: 700 }}>
                ({customDays}d)
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
