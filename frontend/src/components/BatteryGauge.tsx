import { BatteryCharging, Shield, Zap, ArrowUpRight, AlertCircle, ArrowLeftRight } from 'lucide-react';
import type { BatteryBankTelemetry } from '../types';

interface Props {
  capacity: number;
  level: number;
  maxCharge?: number;
  reserve?: number;
  liveNetKw?: number;
  batteryBank?: BatteryBankTelemetry | null;
  onLevelChange: (newLevel: number) => void;
}

export default function BatteryGauge({
  capacity,
  level,
  maxCharge = 95,
  reserve = 30,
  liveNetKw = 0,
  batteryBank,
  onLevelChange,
}: Props) {
  const safeCapacity = Number(capacity) || 0;
  const safeLevel = Number.isFinite(Number(level)) ? Number(level) : 0;
  const currentKwh = ((safeCapacity * safeLevel) / 100).toFixed(2);
  const reserveKwh = ((safeCapacity * reserve) / 100).toFixed(2);
  const maxKwh = ((safeCapacity * maxCharge) / 100).toFixed(2);
  const availableToSellKwh = Math.max(0, ((safeLevel - reserve) / 100) * safeCapacity).toFixed(2);
  const hasBattery = safeCapacity > 0;

  const size = 270;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;

  const startAngle = 150;
  const totalAngle = 240;
  const currentAngle = Math.min(totalAngle, (safeLevel / 100) * totalAngle);

  const polarToCartesian = (centerX: number, centerY: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + r * Math.cos(angleInRadians),
      y: centerY + r * Math.sin(angleInRadians),
    };
  };

  const describeArc = (x: number, y: number, r: number, startAng: number, endAng: number) => {
    const start = polarToCartesian(x, y, r, endAng);
    const end = polarToCartesian(x, y, r, startAng);
    const largeArcFlag = endAng - startAng <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
  };

  const bgPath = describeArc(center, center, radius, startAngle, startAngle + totalAngle);
  const fillPath = describeArc(center, center, radius, startAngle, startAngle + currentAngle);

  let gaugeColor = 'var(--status-on)';
  let statusBadge = { label: 'SURPLUS ACTIVE', color: 'var(--status-on)', icon: ArrowUpRight };

  if (!hasBattery) {
    gaugeColor = 'var(--text-dim)';
    statusBadge = { label: 'NO BATTERY INSTALLED', color: 'var(--text-dim)', icon: AlertCircle };
  } else if (safeLevel <= reserve) {
    gaugeColor = 'var(--status-cut)';
    statusBadge = { label: 'RESERVE DEFICIT', color: 'var(--status-cut)', icon: AlertCircle };
  } else if (safeLevel <= reserve + 10) {
    gaugeColor = 'var(--status-warning)';
    statusBadge = { label: 'APPROACHING RESERVE', color: 'var(--status-warning)', icon: Shield };
  } else if (safeLevel >= maxCharge) {
    gaugeColor = 'var(--accent-cyan)';
    statusBadge = { label: 'MAX CHARGE CAPPED', color: 'var(--accent-cyan)', icon: BatteryCharging };
  } else if (batteryBank && batteryBank.b2SupportKw > 0.02) {
    statusBadge = { label: 'B2 → B1 BALANCING', color: 'var(--accent-cyan)', icon: Zap };
  }

  let timeEstimate: { text: string; isCharge: boolean } | null = null;
  if (liveNetKw > 0.05 && safeLevel < maxCharge) {
    const kwhNeeded = ((maxCharge - safeLevel) / 100) * safeCapacity;
    const hours = kwhNeeded / liveNetKw;
    timeEstimate = {
      text: `Full in ~${hours < 1 ? Math.round(hours * 60) + ' min' : hours.toFixed(1) + ' hrs'}`,
      isCharge: true,
    };
  } else if (liveNetKw < -0.05 && safeLevel > reserve) {
    const kwhToReserve = ((safeLevel - reserve) / 100) * safeCapacity;
    const hours = kwhToReserve / Math.abs(liveNetKw);
    timeEstimate = {
      text: `Reserve in ~${hours < 1 ? Math.round(hours * 60) + ' min' : hours.toFixed(1) + ' hrs'}`,
      isCharge: false,
    };
  }

  const maxMarkerAngle = startAngle + (maxCharge / 100) * totalAngle;
  const mp1 = polarToCartesian(center, center, radius - strokeWidth / 2 - 5, maxMarkerAngle);
  const mp2 = polarToCartesian(center, center, radius + strokeWidth / 2 + 5, maxMarkerAngle);
  const StatusBadgeIcon = statusBadge.icon;

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card-cad-header">
        <div>
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BatteryCharging size={20} color="var(--accent-cyan)" />
            STORAGE BATTERY TELEMETRY
          </h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Real-Time State of Charge (SoC) & Dual-Pack Reserve Protection
          </span>
        </div>
        <span className="card-cad-tag">GAUGE E-101</span>
      </div>

      {/* SVG Arc Gauge */}
      <div style={{ position: 'relative', width: size, height: size * 0.82, margin: '0 auto' }}>
        <svg width={size} height={size * 0.82} viewBox={`0 0 ${size} ${size * 0.85}`}>
          <defs>
            <linearGradient id="gaugeGlowGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--accent-cyan)" />
              <stop offset="100%" stopColor={gaugeColor} />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          <path
            d={bgPath}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {reserve > 0 && (
            <path
              d={describeArc(center, center, radius, startAngle, startAngle + (reserve / 100) * totalAngle)}
              fill="none"
              stroke="rgba(244, 63, 94, 0.4)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}

          {safeLevel > 0 && (
            <path
              d={fillPath}
              fill="none"
              stroke="url(#gaugeGlowGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              filter="url(#glow)"
              style={{ transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          )}

          <line
            x1={mp1.x}
            y1={mp1.y}
            x2={mp2.x}
            y2={mp2.y}
            stroke="var(--accent-cyan)"
            strokeWidth={3}
            strokeDasharray="2,2"
          />
        </svg>

        {/* Center Digital Telemetry */}
        <div
          style={{
            position: 'absolute',
            top: '44%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '3.2rem',
              fontWeight: 800,
              lineHeight: 1,
              color: 'var(--text-main)',
              letterSpacing: '-0.03em',
            }}
          >
            {safeLevel.toFixed(0)}
            <span style={{ fontSize: '1.6rem', color: gaugeColor }}>%</span>
          </div>

          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '1.05rem',
              fontWeight: 700,
              color: 'var(--accent-cyan)',
              marginTop: 4,
            }}
          >
            {currentKwh}{' '}
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              / {safeCapacity} kWh
            </span>
          </div>

          {timeEstimate && (
            <div
              style={{
                marginTop: 4,
                fontSize: '0.72rem',
                fontFamily: 'var(--font-mono)',
                color: timeEstimate.isCharge ? 'var(--status-on)' : 'var(--status-warning)',
                fontWeight: 700,
              }}
            >
              {timeEstimate.isCharge ? '▲ ' : '▼ '}
              {timeEstimate.text}
            </div>
          )}

          <div
            style={{
              marginTop: 6,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '2px 8px',
              borderRadius: '999px',
              fontSize: '0.65rem',
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              background: 'var(--bg-secondary)',
              color: statusBadge.color,
              border: `1px solid ${statusBadge.color}`,
              boxShadow: `0 0 10px ${statusBadge.color}35`,
              whiteSpace: 'nowrap',
            }}
          >
            <StatusBadgeIcon size={10} />
            {statusBadge.label}
          </div>
        </div>
      </div>

      {/* Dual-Battery B1/B2 BMS Strip */}
      {batteryBank && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-subtle)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.74rem',
          }}
        >
          <span>
            <strong style={{ color: 'var(--accent-cyan)' }}>B1 Primary:</strong>{' '}
            {batteryBank.primaryPct.toFixed(1)}%
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-dim)' }}>
            <ArrowLeftRight size={12} color="var(--accent-cyan)" />
            {batteryBank.b2SupportKw > 0.01
              ? `+${batteryBank.b2SupportKw.toFixed(2)} kW B2→B1`
              : `${batteryBank.avgVoltageV}V · ${batteryBank.avgTempC}°C`}
          </span>
          <span>
            <strong style={{ color: 'var(--accent-violet)' }}>B2 Buffer:</strong>{' '}
            {batteryBank.bufferPct.toFixed(1)}%
          </span>
        </div>
      )}

      {/* Threshold Status Badges */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
          background: 'var(--bg-secondary)',
          padding: '10px 12px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-subtle)',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
            Reserve Guard
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: 700, color: 'var(--status-cut)' }}>
            {reserve}%{' '}
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>({reserveKwh} kWh)</span>
          </div>
        </div>

        <div
          style={{
            borderLeft: '1px solid var(--border-subtle)',
            borderRight: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
            Available to Sell
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: 700, color: 'var(--status-on)' }}>
            {availableToSellKwh}{' '}
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>kWh</span>
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
            Max Charge Cap
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
            {maxCharge}%{' '}
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>({maxKwh} kWh)</span>
          </div>
        </div>
      </div>

      {/* Interactive Simulation Slider */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 2 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            Manual Battery Simulation Slider:
          </label>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.85rem',
              color: 'var(--accent-cyan)',
              fontWeight: 700,
            }}
          >
            {safeLevel.toFixed(0)}%
          </span>
        </div>

        <input
          type="range"
          min="0"
          max={maxCharge}
          step="1"
          value={safeLevel}
          onChange={e => onLevelChange(Number(e.target.value))}
          className="slider-input"
          disabled={!hasBattery}
        />

        {/* Quick Presets */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
          {[15, 25, 40, 65, 80, maxCharge].map(val => (
            <button
              key={val}
              onClick={() => onLevelChange(val)}
              disabled={!hasBattery}
              className="btn btn-secondary btn-sm"
              style={{
                flex: 1,
                padding: '4px 6px',
                fontSize: '0.72rem',
                fontFamily: 'var(--font-mono)',
                borderColor:
                  Math.round(safeLevel) === val ? 'var(--accent-cyan)' : 'var(--border-subtle)',
                background:
                  Math.round(safeLevel) === val ? 'var(--accent-cyan-subtle)' : 'transparent',
                color: Math.round(safeLevel) === val ? 'var(--accent-cyan)' : 'var(--text-muted)',
              }}
            >
              {val}%
            </button>
          ))}
        </div>

        {/* 10-Year Lifecycle Status Indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '7px 12px',
            borderRadius: 8,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.72rem',
            color: 'var(--text-dim)',
            fontFamily: 'var(--font-mono)',
            marginTop: 2,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--status-on)',
                display: 'inline-block',
              }}
            />
            10-Yr Lifecycle Active
          </span>
          <span style={{ color: 'var(--status-on)', fontWeight: 700 }}>~4,000 Cycles Rating</span>
        </div>
      </div>
    </div>
  );
}
