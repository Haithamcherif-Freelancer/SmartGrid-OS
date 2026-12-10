import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  Play,
  Pause,
  Sun,
  Moon,
  Cloud,
  Zap,
  Maximize2,
  Minimize2,
  Eye,
  Home as HomeIcon,
  Layers,
  ArrowUpRight,
  X,
} from 'lucide-react';
import type { CalculationsSummary, GridTelemetry, Home } from '../types';
import type { Theme } from '../store/gridStore';
import { VillaScene, normalizeZonesToVilla, type CameraPreset } from './VillaScene';

interface SmartHome3DProps {
  home: Home | undefined;
  calculations: CalculationsSummary;
  telemetry: GridTelemetry | null;
  theme: Theme;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onInspectZone: () => void;
  sendCommand: (type: string, value?: unknown, role?: 'primary' | 'buffer' | 'all') => void;
}

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            padding: 24,
            textAlign: 'center',
            gap: 8,
          }}
        >
          <HomeIcon size={32} color="var(--accent-cyan)" />
          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>3D Renderer Unavailable</div>
          <div style={{ fontSize: '0.8rem' }}>
            WebGL context could not be initialized on this device. Telemetry & controls remain active.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function SmartHome3D({
  home,
  calculations,
  telemetry,
  theme,
  isExpanded,
  onToggleExpand,
  onInspectZone,
  sendCommand,
}: SmartHome3DProps) {
  const [preset, setPreset] = useState<CameraPreset>('cutaway');
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const isRunning = telemetry?.isRunning ?? true;
  const simHour = telemetry?.simHour ?? 10.5;
  const simSpeed = telemetry?.simSpeed ?? 10;
  const liveSolarKw = (telemetry?.solar?.generationW ?? 0) / 1000;
  const liveHouseKw = (telemetry?.totalLoadW ?? calculations.activeLoadKw * 1000) / 1000;
  const liveNetKw = (telemetry?.netPowerW ?? 0) / 1000;
  const gridDrawKw = (telemetry?.gridDrawW ?? 0) / 1000;
  const weatherFactor = telemetry?.solar?.weatherFactor ?? 1.0;
  const surgeW = telemetry?.applianceSurgeW ?? 0;

  const b1Pct = telemetry?.batteryBank?.primaryPct ?? home?.level ?? 0;
  const b2Pct = telemetry?.batteryBank?.bufferPct ?? home?.level ?? 0;
  const combinedPct = calculations.currentLevel ?? 0;

  const rooms = useMemo(
    () => normalizeZonesToVilla(calculations.zonesSummary),
    [calculations.zonesSummary]
  );

  const selectedZone = calculations.zonesSummary.find(z => z.id === selectedZoneId) || null;
  const isDaytime = simHour >= 6 && simHour <= 19.5;
  const isCharging = liveNetKw > 0.05;
  const isDischarging = liveNetKw < -0.05;
  const flowColor = isCharging
    ? 'var(--status-on)'
    : isDischarging
      ? 'var(--accent-cyan)'
      : 'var(--text-dim)';

  const hourInt = Math.floor(simHour);
  const minInt = Math.floor((simHour - hourInt) * 60);
  const timeStr = `${String(hourInt).padStart(2, '0')}:${String(minInt).padStart(2, '0')}`;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 3D WebGL Canvas */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <CanvasErrorBoundary>
          <Canvas shadows camera={{ position: [6.8, 5.4, 7.2], fov: 42 }} dpr={[1, 2]}>
            <VillaScene
              rooms={rooms}
              preset={preset}
              selectedZoneId={selectedZoneId}
              onSelectZone={id => setSelectedZoneId(prev => (prev === id ? null : id))}
              b1Pct={b1Pct}
              b2Pct={b2Pct}
              liveSolarKw={liveSolarKw}
              liveNetKw={liveNetKw}
              gridDrawKw={gridDrawKw}
              availableSellKwh={calculations.availableSellKwh}
              hasOpenP2P={Boolean(telemetry?.p2pAlert)}
              simHour={simHour}
              weatherFactor={weatherFactor}
              surgeW={surgeW}
              isDark={isDark}
            />
          </Canvas>
        </CanvasErrorBoundary>

        {/* TOP-LEFT HUD: Tesla Battery & Power Status */}
        <div
          className="tesla-hud-glass"
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            borderRadius: 'var(--radius-lg)',
            padding: '10px 14px',
            minWidth: 185,
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.85rem',
                fontWeight: 800,
                lineHeight: 1,
                color: 'var(--text-main)',
              }}
            >
              {combinedPct.toFixed(0)}
              <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)', marginLeft: 1 }}>%</span>
            </span>
            <span
              className="mono"
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: flowColor,
              }}
            >
              {isCharging ? `+${liveNetKw.toFixed(2)} kW` : `${liveNetKw.toFixed(2)} kW`}
            </span>
          </div>

          <div
            style={{
              fontSize: '0.68rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-muted)',
              marginTop: 3,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <span>{calculations.currentKwhInBattery.toFixed(1)} / {home?.capacity ?? 0} kWh</span>
            <span style={{ color: flowColor, fontWeight: 700 }}>
              {isCharging ? 'CHARGING' : isDischarging ? 'SUPPLYING' : 'IDLE'}
            </span>
          </div>

          {/* Dual B1 / B2 Mini Bars */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
            {[
              { label: 'B1', val: b1Pct, color: 'var(--accent-cyan)' },
              { label: 'B2', val: b2Pct, color: 'var(--accent-violet)' },
            ].map(b => (
              <div key={b.label}>
                <div
                  className="mono"
                  style={{
                    fontSize: '0.62rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--text-dim)',
                    marginBottom: 2,
                  }}
                >
                  <span>{b.label}</span>
                  <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>{b.val.toFixed(0)}%</span>
                </div>
                <div
                  style={{
                    height: 4,
                    borderRadius: 999,
                    background: 'var(--border-color)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, b.val))}%`,
                      height: '100%',
                      background: b.color,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* TOP-RIGHT HUD: Camera Presets + Expand 3D */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <div
            className="tesla-hud-glass"
            style={{
              display: 'flex',
              padding: 3,
              borderRadius: 'var(--radius-md)',
              gap: 2,
            }}
          >
            {(
              [
                { id: 'cutaway', label: 'Cutaway', icon: Layers },
                { id: 'exterior', label: '3D Home', icon: HomeIcon },
                { id: 'top', label: 'Top', icon: Eye },
              ] as const
            ).map(cam => {
              const Icon = cam.icon;
              const active = preset === cam.id;
              return (
                <button
                  key={cam.id}
                  onClick={() => setPreset(cam.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px',
                    borderRadius: 8,
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    background: active ? 'var(--accent-cyan)' : 'transparent',
                    color: active ? (isDark ? '#07080b' : '#ffffff') : 'var(--text-muted)',
                  }}
                  title={`${cam.label} Camera`}
                >
                  <Icon size={12} />
                  <span>{cam.label}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={onToggleExpand}
            className="tesla-hud-glass"
            style={{
              width: 32,
              height: 32,
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-main)',
            }}
            title={isExpanded ? 'Exit Full 3D View' : 'Expand 3D Twin'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        {/* Selected 3D Zone Quick Card */}
        {selectedZone && (
          <div
            className="tesla-hud-glass"
            style={{
              position: 'absolute',
              bottom: 12,
              left: 12,
              right: 12,
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              animation: 'slideUp 0.16s ease',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  className={`badge ${
                    selectedZone.state === 'CUT'
                      ? 'badge-cut'
                      : selectedZone.state === 'WARNING'
                        ? 'badge-warning'
                        : 'badge-on'
                  }`}
                >
                  {selectedZone.state}
                </span>
                <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                  P{selectedZone.priority} · {selectedZone.name}
                </strong>
              </div>
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 3 }}>
                Load {(selectedZone.totalWatts / 1000).toFixed(2)} kW · {selectedZone.devices.length} devices · Cutoff{' '}
                {selectedZone.cutOffPercent}%
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button onClick={onInspectZone} className="btn btn-primary btn-sm" style={{ padding: '5px 10px' }}>
                <span>Edit</span>
                <ArrowUpRight size={13} />
              </button>
              <button
                onClick={() => setSelectedZoneId(null)}
                className="btn-icon"
                style={{ padding: 5 }}
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM TELEMETRY + SIM STRIP INSIDE LEFT PANE */}
      <div
        style={{
          borderTop: '1px solid var(--border-color)',
          background: 'var(--bg-secondary)',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
          flexShrink: 0,
        }}
      >
        {/* 4 Compact Live Flow Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          <MiniStat label="Solar" value={`${liveSolarKw.toFixed(2)} kW`} color="var(--solar-gold)" />
          <MiniStat label="Load" value={`${liveHouseKw.toFixed(2)} kW`} color="var(--text-main)" />
          <MiniStat
            label="Grid"
            value={`${gridDrawKw.toFixed(2)} kW`}
            color={gridDrawKw > 0.05 ? 'var(--accent-blue)' : 'var(--text-dim)'}
          />
          <MiniStat
            label="P2P Pool"
            value={`${calculations.availableSellKwh.toFixed(1)} kWh`}
            color="var(--accent-violet)"
          />
        </div>

        {/* Tesla-style Time & Sim Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            onClick={() => sendCommand('set_running', !isRunning)}
            className={`btn btn-sm ${isRunning ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '4px 10px', fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}
          >
            {isRunning ? <Pause size={12} /> : <Play size={12} />}
            {isRunning ? 'LIVE' : 'PAUSED'}
          </button>

          {/* Sun Hour Scrubber */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 110 }}>
            {isDaytime ? (
              <Sun size={14} color="var(--solar-gold)" />
            ) : (
              <Moon size={14} color="#818cf8" />
            )}
            <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, minWidth: 38 }}>
              {timeStr}
            </span>
            <input
              type="range"
              min={0}
              max={24}
              step={0.1}
              value={simHour}
              onChange={e => sendCommand('set_hour', Number(e.target.value))}
              className="slider-input"
              style={{ height: 4 }}
              title="Scrub time of day (0h – 24h)"
            />
          </div>

          {/* Weather & Surge Quick Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              onClick={() => sendCommand('set_weather', weatherFactor > 0.6 ? 0.35 : 1.0)}
              className="btn btn-secondary btn-sm"
              style={{
                padding: '4px 8px',
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                borderColor: weatherFactor < 0.7 ? 'var(--status-warning)' : undefined,
                color: weatherFactor < 0.7 ? 'var(--status-warning)' : undefined,
              }}
              title="Toggle Sunny / Cloudy Irradiance"
            >
              <Cloud size={11} />
              {weatherFactor < 0.7 ? '35%' : '100%'}
            </button>
            <button
              onClick={() => sendCommand('set_surge', surgeW > 0 ? 0 : 2000)}
              className="btn btn-secondary btn-sm"
              style={{
                padding: '4px 8px',
                fontSize: '0.68rem',
                fontFamily: 'var(--font-mono)',
                borderColor: surgeW > 0 ? 'var(--status-cut)' : undefined,
                color: surgeW > 0 ? 'var(--status-cut)' : undefined,
              }}
              title="Simulate +2.0 kW Surge"
            >
              <Zap size={11} />
              {surgeW > 0 ? 'Surge' : '+2kW'}
            </button>
          </div>

          {/* Speed Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            {[1, 10, 30, 120].map(spd => (
              <button
                key={spd}
                onClick={() => sendCommand('set_speed', spd)}
                style={{
                  padding: '3px 6px',
                  fontSize: '0.66rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  borderRadius: 6,
                  background: simSpeed === spd ? 'var(--accent-cyan)' : 'var(--bg-tertiary)',
                  color: simSpeed === spd ? (isDark ? '#07080b' : '#fff') : 'var(--text-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      style={{
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-sm)',
        padding: '6px 8px',
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontSize: '0.58rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--text-dim)',
        }}
      >
        {label}
      </div>
      <div
        className="mono"
        style={{
          fontSize: '0.78rem',
          fontWeight: 800,
          color,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value}
      </div>
    </div>
  );
}
