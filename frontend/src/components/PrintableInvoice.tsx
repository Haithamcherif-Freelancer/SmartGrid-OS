import { useState, useEffect } from 'react';
import {
  Printer,
  Zap,
  Calendar,
  CheckCircle,
  Sparkles,
  ArrowUpRight,
  Activity,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import { computeCalculations } from '../utils/calculations';
import { addDaysToDateString, computeInclusiveDays, toDateInputValue } from '../utils/dateRange';
import type { GridTelemetry, Home, STEGSimulateResponse } from '../types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

interface Props {
  home: Home | undefined;
  telemetry: GridTelemetry | null;
  onNavigateMarketplace: () => void;
}

export default function PrintableInvoice({ home, telemetry, onNavigateMarketplace }: Props) {
  const now = new Date();
  const { storeData } = useGridStore();

  const [mode, setMode] = useState<'live' | 'month' | 'custom'>('live');
  const [selYear, setSelYear] = useState(now.getFullYear());
  const [selMonth, setSelMonth] = useState(now.getMonth());
  const [customEndDate, setCustomEndDate] = useState(() => toDateInputValue(new Date()));
  const [customStartDate, setCustomStartDate] = useState(() =>
    addDaysToDateString(toDateInputValue(new Date()), -13)
  );
  const [zoneFilter, setZoneFilter] = useState('all');
  const [stegResult, setStegResult] = useState<STEGSimulateResponse | null>(null);

  const customDays = computeInclusiveDays(customStartDate, customEndDate);
  const periodDays =
    mode === 'live' ? 1 : mode === 'month' ? getDaysInMonth(selYear, selMonth) : customDays;
  const isLive = mode === 'live';

  const calc = computeCalculations(home, telemetry, periodDays, isLive);
  const {
    zonesSummary,
    currency,
    gridPrice,
    availableSellKwh,
    potentialRevenue,
    currentLevel,
    currentKwhInBattery,
    reservePercent,
  } = calc;

  const displayed = zoneFilter === 'all' ? zonesSummary : zonesSummary.filter(z => z.id === zoneFilter);
  const totalKwh = displayed.reduce((a, z) => a + z.periodKwh, 0);
  const totalAmount = displayed.reduce((a, z) => a + z.periodCost, 0);

  // Sync STEG progressive tariff breakdown from unified backend API
  useEffect(() => {
    const tradesRev = (storeData?.trades || [])
      .filter(t => !home || t.sellerHomeId === home.id)
      .reduce((s, t) => s + t.amount, 0);
    const solarOffset = isLive
      ? telemetry?.monthlySolarOffsetKwh ?? 0
      : (home?.solarKwp || 6.5) * (home?.sunHours || 5.8) * periodDays * 0.65;

    const controller = new AbortController();
    const billKwh = Math.max(0, totalKwh);
    fetch('/api/v1/billing/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        kwh: parseFloat(billKwh.toFixed(2)),
        solarOffsetKwh: parseFloat(solarOffset.toFixed(2)),
        p2pRevenueTnd: parseFloat(tradesRev.toFixed(2)),
      }),
    })
      .then(r => (r.ok ? (r.json() as Promise<STEGSimulateResponse>) : null))
      .then(data => {
        if (data) setStegResult(data);
      })
      .catch(err => {
        if (err instanceof Error && err.name === 'AbortError') return;
      });

    return () => controller.abort();
  }, [totalKwh, periodDays, isLive, home?.id, home?.solarKwp, home?.sunHours, telemetry?.monthlySolarOffsetKwh, storeData?.trades]);

  const periodLabel =
    mode === 'live'
      ? 'Real-Time Simulation (Live)'
      : mode === 'month'
        ? `${MONTHS[selMonth]} ${selYear} (${periodDays} days)`
        : `${customStartDate} → ${customEndDate} (${customDays} days)`;

  const invoiceNo = `INV-${selYear}-${Math.floor(2000 + selMonth * 100 + 42)}`;
  const issueDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const prevMonth = () => {
    if (selMonth === 0) {
      setSelMonth(11);
      setSelYear(y => y - 1);
    } else setSelMonth(m => m - 1);
  };
  const nextMonth = () => {
    const limit = now.getMonth() + (now.getFullYear() - selYear) * 12;
    if (selMonth + 12 * (selYear - now.getFullYear()) < limit) {
      if (selMonth === 11) {
        setSelMonth(0);
        setSelYear(y => y + 1);
      } else setSelMonth(m => m + 1);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Period & Mode Selector Panel */}
      <div className="card no-print">
        <div className="card-cad-header">
          <div>
            <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={20} color="var(--accent-cyan)" />
              BILLING PERIOD SELECTOR
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Choose invoice period — live simulation, a specific month, or a custom duration
            </span>
          </div>
          <button onClick={() => window.print()} className="btn btn-primary btn-sm">
            <Printer size={14} />
            Print / PDF
          </button>
        </div>

        {/* Mode Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {(
            [
              { id: 'live', label: '⚡ Live Simulation', desc: 'Updates every 2 s' },
              { id: 'month', label: '📅 Month Statement', desc: 'Pick any month' },
              { id: 'custom', label: '⚙ Custom Duration', desc: `${customDays}d` },
            ] as const
          ).map(m => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className="btn btn-sm"
              style={{
                background:
                  mode === m.id ? 'linear-gradient(135deg,var(--accent-cyan),var(--accent-blue))' : 'var(--bg-tertiary)',
                color: mode === m.id ? '#fff' : 'var(--text-main)',
                border: mode === m.id ? 'none' : '1px solid var(--border-color)',
                boxShadow: mode === m.id ? '0 2px 10px var(--accent-cyan-glow)' : 'none',
                fontWeight: 700,
              }}
            >
              {m.label}
              <span style={{ fontSize: '0.68rem', opacity: 0.75, fontWeight: 400 }}> · {m.desc}</span>
            </button>
          ))}
        </div>

        {/* Month Picker */}
        {mode === 'month' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <button onClick={prevMonth} className="btn-icon btn btn-secondary btn-sm" style={{ padding: '4px 8px' }}>
              <ChevronLeft size={16} />
            </button>
            <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.1rem', flex: 1, textAlign: 'center', minWidth: 160 }}>
              {MONTHS[selMonth]} {selYear}
            </div>
            <button onClick={nextMonth} className="btn-icon btn btn-secondary btn-sm" style={{ padding: '4px 8px' }}>
              <ChevronRight size={16} />
            </button>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              {getDaysInMonth(selYear, selMonth)} days
            </div>
          </div>
        )}

        {/* Custom Calendar Range */}
        {mode === 'custom' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              padding: '12px 16px',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label
                htmlFor="invoice-custom-start"
                style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
              >
                From:
              </label>
              <input
                id="invoice-custom-start"
                type="date"
                value={customStartDate}
                max={customEndDate}
                onChange={e => {
                  const val = e.target.value;
                  if (!val) return;
                  setCustomStartDate(val);
                  if (val > customEndDate) setCustomEndDate(val);
                }}
                className="form-input mono"
                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label
                htmlFor="invoice-custom-end"
                style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
              >
                To:
              </label>
              <input
                id="invoice-custom-end"
                type="date"
                value={customEndDate}
                min={customStartDate}
                onChange={e => {
                  const val = e.target.value;
                  if (!val) return;
                  setCustomEndDate(val);
                  if (val < customStartDate) setCustomStartDate(val);
                }}
                className="form-input mono"
                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              />
            </div>

            <span
              className="mono"
              style={{
                marginLeft: 'auto',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--accent-cyan)',
              }}
            >
              {customDays} {customDays === 1 ? 'day' : 'days'} selected
            </span>
          </div>
        )}

        {/* Live ticker banner */}
        {isLive && (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '8px 14px',
              background: 'var(--status-on-bg)',
              border: '1px solid var(--status-on-border)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.82rem',
              color: 'var(--status-on)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="pulse-dot on" />
              <Activity size={14} />
              <strong>LIVE MODE:</strong> Invoice updates in real time with every backend telemetry tick
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
              {totalKwh.toFixed(3)} kWh · {totalAmount.toFixed(2)} {currency}
            </span>
          </div>
        )}

        {/* Zone filter */}
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Filter zone:</span>
          <select
            value={zoneFilter}
            onChange={e => setZoneFilter(e.target.value)}
            className="form-select"
            style={{ maxWidth: 260, padding: '6px 10px', fontSize: '0.84rem' }}
          >
            <option value="all">All Zones (Full House)</option>
            {zonesSummary.map(z => (
              <option key={z.id} value={z.id}>
                {z.name} · P{z.priority}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Invoice Paper Document */}
      <div
        className="card invoice-paper"
        style={{
          background: '#fff',
          color: '#0f172a',
          padding: '40px 44px',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-md)',
          border: '1px solid #cbd5e1',
          maxWidth: 960,
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '2.5px solid #0f172a',
            paddingBottom: 20,
            marginBottom: 26,
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg,#0369a1,#2563eb)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                }}
              >
                <Zap size={22} />
              </div>
              <div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#0f172a' }}>
                  HOME ENERGY PLATFORM
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'var(--font-mono)', letterSpacing: '0.04em' }}>
                  MICROGRID BILLING & STEG ENERGY AUDIT
                </div>
              </div>
            </div>
            <div style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.7 }}>
              <div><strong>Property:</strong> {home?.name}</div>
              <div><strong>Battery:</strong> {home?.capacity} kWh · {currentLevel.toFixed(0)}% SoC</div>
              <div><strong>Solar Array:</strong> {home?.solarKwp || 6.5} kWp</div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div
              style={{
                display: 'inline-block',
                background: isLive ? '#059669' : '#0369a1',
                color: '#fff',
                padding: '4px 12px',
                borderRadius: 4,
                fontSize: '0.72rem',
                fontWeight: 700,
                fontFamily: 'var(--font-mono)',
                marginBottom: 8,
                letterSpacing: '0.04em',
              }}
            >
              {isLive ? 'REAL-TIME LIVE' : 'BILLING STATEMENT'}
            </div>
            <div style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.7 }}>
              <div><strong>Invoice #:</strong> {invoiceNo}</div>
              <div><strong>Issued:</strong> {issueDate}</div>
              <div><strong>Period:</strong> {periodLabel}</div>
              <div><strong>Flat Ref Rate:</strong> {gridPrice.toFixed(2)} {currency}/kWh</div>
            </div>
          </div>
        </div>

        {/* Zone filter banner */}
        {zoneFilter !== 'all' && (
          <div
            style={{
              background: '#f0f9ff',
              border: '1px solid #bae6fd',
              padding: '8px 14px',
              borderRadius: 6,
              marginBottom: 20,
              fontSize: '0.84rem',
              color: '#0369a1',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle size={15} />
            Filtered: <strong>{displayed[0]?.name}</strong>
          </div>
        )}

        {/* Itemized zone tables */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {displayed.map(zone => (
            <div key={zone.id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#f8fafc',
                  borderLeft: `4px solid ${
                    zone.state === 'CUT' ? '#dc2626' : zone.state === 'WARNING' ? '#d97706' : '#0369a1'
                  }`,
                  padding: '8px 14px',
                  marginBottom: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#0f172a' }}>
                  {zone.name}
                  <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400, marginLeft: 8 }}>
                    Priority {zone.priority}
                    {zone.priority === 1 ? ' (Vital)' : ''}
                  </span>
                  {zone.isCut && (
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: '0.68rem',
                        fontFamily: 'var(--font-mono)',
                        background: '#fef2f2',
                        color: '#dc2626',
                        border: '1px solid #fca5a5',
                        padding: '1px 6px',
                        borderRadius: 3,
                      }}
                    >
                      CUT
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: '#0369a1', fontWeight: 700 }}>
                  {zone.periodKwh.toFixed(2)} kWh · {zone.periodCost.toFixed(2)} {currency}
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px' }}>Appliance</th>
                    <th style={{ padding: '6px 8px' }}>Power</th>
                    <th style={{ padding: '6px 8px' }}>Qty</th>
                    <th style={{ padding: '6px 8px' }}>h/day</th>
                    <th style={{ padding: '6px 8px' }}>Energy ({isLive ? 'live' : `${periodDays}d`})</th>
                    <th style={{ padding: '6px 8px' }}>Rate</th>
                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Amount ({currency})</th>
                  </tr>
                </thead>
                <tbody>
                  {zone.devicesBreakdown?.length ? (
                    zone.devicesBreakdown.map((dev, i) => (
                      <tr key={dev.id || i} style={{ borderBottom: '1px solid #f1f5f9', color: '#1e293b' }}>
                        <td style={{ padding: '8px', fontWeight: 600 }}>{dev.name}</td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)' }}>{dev.watts} W</td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)' }}>{dev.quantity}</td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)' }}>{dev.hoursPerDay} h</td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0369a1' }}>
                          {dev.periodKwh.toFixed(3)} kWh
                        </td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)' }}>{gridPrice.toFixed(2)}</td>
                        <td style={{ padding: '8px', fontFamily: 'var(--font-mono)', fontWeight: 700, textAlign: 'right' }}>
                          {dev.periodCost.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} style={{ padding: '10px 8px', color: '#94a3b8', fontStyle: 'italic' }}>
                        No appliances in this zone.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        {/* Grand Total */}
        <div
          style={{
            marginTop: 28,
            paddingTop: 18,
            borderTop: '2.5px solid #0f172a',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div style={{ maxWidth: 400, fontSize: '0.78rem', color: '#64748b', lineHeight: 1.6 }}>
            <strong>Notes:</strong> Calculations are based on rated device wattages and usage cycles.
            Solar production offsets and automated load-shedding may apply.
            {isLive && ' Live values accumulate with each simulation tick.'}
          </div>
          <div style={{ minWidth: 260, textAlign: 'right' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.88rem' }}>
              <span style={{ color: '#64748b' }}>Total Energy:</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{totalKwh.toFixed(2)} kWh</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.88rem' }}>
              <span style={{ color: '#64748b' }}>Flat Ref Rate:</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{gridPrice.toFixed(2)} {currency}/kWh</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 0',
                marginTop: 6,
                borderTop: '1px solid #cbd5e1',
                fontSize: '1.3rem',
                fontWeight: 800,
              }}
            >
              <span>TOTAL:</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: '#0369a1' }}>
                {totalAmount.toFixed(2)} {currency}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* STEG Progressive Tariff Simulation Card (from Bida engine) */}
      {stegResult && (
        <div className="card no-print">
          <div className="card-cad-header">
            <div>
              <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Receipt size={18} color="var(--accent-cyan)" />
                STEG PROGRESSIVE TARIFF AUDIT (TUNISIA)
              </h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Official 6-tranche progressive calculation with solar self-consumption & P2P revenue offset
              </span>
            </div>
            <span className="card-cad-tag">STEG TRANCHES</span>
          </div>

          <div style={{ overflowX: 'auto', marginBottom: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-dim)', textAlign: 'left' }}>
                  <th style={{ padding: '7px 10px' }}>Tranche</th>
                  <th style={{ padding: '7px 10px' }}>kWh Used</th>
                  <th style={{ padding: '7px 10px' }}>Rate (millimes)</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Cost (TND)</th>
                </tr>
              </thead>
              <tbody>
                {stegResult.tranches.map((t, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '7px 10px', fontWeight: 600 }}>{t.label}</td>
                    <td style={{ padding: '7px 10px', fontFamily: 'var(--font-mono)' }}>{t.kwh.toFixed(2)} kWh</td>
                    <td style={{ padding: '7px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{t.rate} millimes</td>
                    <td style={{ padding: '7px 10px', fontFamily: 'var(--font-mono)', fontWeight: 700, textAlign: 'right', color: 'var(--accent-cyan)' }}>
                      {(t.cost / 1000).toFixed(3)} TND
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {stegResult.summary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div className="metric-mini">
                <div className="metric-mini-label">Gross STEG Tariff</div>
                <div className="metric-mini-value">{stegResult.summary.grossBill.totalTND.toFixed(3)} TND</div>
              </div>
              <div className="metric-mini">
                <div className="metric-mini-label">Solar Self-Consumption Savings</div>
                <div className="metric-mini-value" style={{ color: 'var(--solar-gold)' }}>
                  −{stegResult.summary.solarSavingsTND.toFixed(3)} TND
                </div>
              </div>
              <div className="metric-mini">
                <div className="metric-mini-label">P2P Trading Credits</div>
                <div className="metric-mini-value" style={{ color: 'var(--status-on)' }}>
                  −{stegResult.summary.p2pRevenueTND.toFixed(3)} TND
                </div>
              </div>
              <div className="metric-mini">
                <div className="metric-mini-label">Net Balance</div>
                <div
                  className="metric-mini-value"
                  style={{
                    color:
                      stegResult.summary.netPayableOrProfitTND <= 0
                        ? 'var(--status-on)'
                        : 'var(--accent-cyan)',
                  }}
                >
                  {stegResult.summary.netPayableOrProfitTND <= 0
                    ? `+${Math.abs(stegResult.summary.netPayableOrProfitTND).toFixed(3)} TND Profit`
                    : `${stegResult.summary.netPayableOrProfitTND.toFixed(3)} TND Due`}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Energy Audit Summary */}
      <div className="card no-print">
        <div className="card-cad-header">
          <div>
            <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--accent-cyan)" />
              ENERGY AUDIT & ARBITRAGE SUMMARY
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Battery balance, sell potential & P2P recommendations
            </span>
          </div>
          <span className="card-cad-tag">AUDIT</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12, marginBottom: 16 }}>
          <div className="metric-mini">
            <div className="metric-mini-label">Battery Remaining</div>
            <div className="metric-mini-value" style={{ color: 'var(--accent-cyan)' }}>
              {currentLevel.toFixed(0)}%
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 400, marginLeft: 4 }}>
                ({currentKwhInBattery.toFixed(1)} kWh)
              </span>
            </div>
          </div>
          <div className="metric-mini">
            <div className="metric-mini-label">Sellable Above Reserve</div>
            <div className="metric-mini-value" style={{ color: 'var(--status-on)' }}>
              {availableSellKwh.toFixed(2)} kWh
            </div>
          </div>
          <div className="metric-mini">
            <div className="metric-mini-label">Potential Revenue</div>
            <div className="metric-mini-value" style={{ color: 'var(--solar-gold)' }}>
              {potentialRevenue.toFixed(2)} {currency}
            </div>
          </div>
        </div>

        <div
          style={{
            background: availableSellKwh > 1 ? 'var(--status-on-bg)' : 'var(--status-cut-bg)',
            border: `1px solid ${availableSellKwh > 1 ? 'var(--status-on-border)' : 'var(--status-cut-border)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <span className={`badge ${availableSellKwh > 1 ? 'badge-on' : 'badge-cut'}`} style={{ marginBottom: 6 }}>
              {availableSellKwh > 1 ? '✓ SELL SURPLUS ENERGY' : '⚠ KEEP FOR RESILIENCE'}
            </span>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 4 }}>
              {availableSellKwh > 1
                ? `${availableSellKwh.toFixed(1)} kWh above the ${reservePercent}% reserve. Selling yields +${potentialRevenue.toFixed(2)} ${currency} at zero household risk.`
                : `Battery is near the ${reservePercent}% reserve buffer. Keep energy to protect vital circuits.`}
            </p>
          </div>
          <button onClick={onNavigateMarketplace} className="btn btn-secondary btn-sm">
            Marketplace <ArrowUpRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
