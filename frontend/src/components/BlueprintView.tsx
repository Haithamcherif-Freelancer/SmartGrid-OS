import { useState, useRef, useEffect } from 'react';
import {
  Move,
  RotateCcw,
  Grid,
  CheckCircle,
  AlertTriangle,
  Power,
  Compass,
  Layers,
  LayoutList,
} from 'lucide-react';
import { useGridStore } from '../store/gridStore';
import type { CalculationsSummary, ZoneSummary } from '../types';

interface Props {
  homeId: string;
  calculations: CalculationsSummary;
  b1Pct?: number;
  b2Pct?: number;
}

interface DragState {
  zoneId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  lastX: number;
  lastY: number;
}

interface ResizeState {
  zoneId: string;
  startX: number;
  startY: number;
  origW: number;
  origH: number;
  lastW: number;
  lastH: number;
}

export default function BlueprintView({ homeId, calculations, b1Pct, b2Pct }: Props) {
  const { zonesSummary, currency, currentLevel, activeLoadKw } = calculations;
  const canvasRef = useRef<HTMLDivElement>(null);
  const { updateZoneLocal, updateZone } = useGridStore();

  const [snapToGrid, setSnapToGrid] = useState(true);
  const [viewMode, setViewMode] = useState<'canvas' | 'cards'>('canvas');
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const dragLatestRef = useRef<DragState | null>(null);
  const resizeLatestRef = useRef<ResizeState | null>(null);

  const GRID_SIZE = 20;

  const handleStartDrag = (clientX: number, clientY: number, zone: ZoneSummary) => {
    const state: DragState = {
      zoneId: zone.id,
      startX: clientX,
      startY: clientY,
      origX: zone.x || 40,
      origY: zone.y || 40,
      lastX: zone.x || 40,
      lastY: zone.y || 40,
    };
    dragLatestRef.current = state;
    setDragState(state);
  };

  const handleMouseDownDrag = (e: React.MouseEvent, zone: ZoneSummary) => {
    const target = e.target as HTMLElement;
    if (target.closest('.room-controls') || target.closest('.room-resize-handle')) return;
    e.preventDefault();
    handleStartDrag(e.clientX, e.clientY, zone);
  };

  const handleTouchStartDrag = (e: React.TouchEvent, zone: ZoneSummary) => {
    const target = e.target as HTMLElement;
    if (target.closest('.room-controls') || target.closest('.room-resize-handle')) return;
    if (e.touches && e.touches[0]) {
      handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone);
    }
  };

  const handleStartResize = (clientX: number, clientY: number, zone: ZoneSummary) => {
    const state: ResizeState = {
      zoneId: zone.id,
      startX: clientX,
      startY: clientY,
      origW: zone.width || 330,
      origH: zone.height || 230,
      lastW: zone.width || 330,
      lastH: zone.height || 230,
    };
    resizeLatestRef.current = state;
    setResizeState(state);
  };

  const handleMouseDownResize = (e: React.MouseEvent, zone: ZoneSummary) => {
    e.stopPropagation();
    e.preventDefault();
    handleStartResize(e.clientX, e.clientY, zone);
  };

  const handleTouchStartResize = (e: React.TouchEvent, zone: ZoneSummary) => {
    e.stopPropagation();
    if (e.touches && e.touches[0]) {
      handleStartResize(e.touches[0].clientX, e.touches[0].clientY, zone);
    }
  };

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (dragState) {
        const deltaX = clientX - dragState.startX;
        const deltaY = clientY - dragState.startY;
        let newX = Math.max(10, dragState.origX + deltaX);
        let newY = Math.max(10, dragState.origY + deltaY);

        if (snapToGrid) {
          newX = Math.round(newX / GRID_SIZE) * GRID_SIZE;
          newY = Math.round(newY / GRID_SIZE) * GRID_SIZE;
        }
        if (dragLatestRef.current) {
          dragLatestRef.current.lastX = newX;
          dragLatestRef.current.lastY = newY;
        }
        updateZoneLocal(homeId, dragState.zoneId, { x: newX, y: newY });
      }

      if (resizeState) {
        const deltaW = clientX - resizeState.startX;
        const deltaH = clientY - resizeState.startY;
        let newW = Math.max(240, resizeState.origW + deltaW);
        let newH = Math.max(170, resizeState.origH + deltaH);

        if (snapToGrid) {
          newW = Math.round(newW / GRID_SIZE) * GRID_SIZE;
          newH = Math.round(newH / GRID_SIZE) * GRID_SIZE;
        }
        if (resizeLatestRef.current) {
          resizeLatestRef.current.lastW = newW;
          resizeLatestRef.current.lastH = newH;
        }
        updateZoneLocal(homeId, resizeState.zoneId, { width: newW, height: newH });
      }
    };

    const handleMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleEnd = () => {
      if (dragLatestRef.current) {
        const d = dragLatestRef.current;
        void updateZone(homeId, d.zoneId, { x: d.lastX, y: d.lastY });
        dragLatestRef.current = null;
      }
      if (resizeLatestRef.current) {
        const r = resizeLatestRef.current;
        void updateZone(homeId, r.zoneId, { width: r.lastW, height: r.lastH });
        resizeLatestRef.current = null;
      }
      setDragState(null);
      setResizeState(null);
    };

    if (dragState || resizeState) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [dragState, resizeState, snapToGrid, homeId, updateZoneLocal, updateZone]);

  const handleAutoLayout = () => {
    const columns = window.innerWidth < 768 ? 1 : 2;
    const padding = 20;
    const roomW = window.innerWidth < 768 ? 300 : 340;
    const roomH = 240;

    zonesSummary.forEach((zone, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      void updateZone(homeId, zone.id, {
        x: padding + col * (roomW + padding),
        y: padding + row * (roomH + padding),
        width: roomW,
        height: roomH,
      });
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Control Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={20} color="var(--accent-cyan)" />
            BLUEPRINT FLOOR-PLAN
          </h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Interactive room zones: Touch or drag tiles to layout rooms
          </span>
        </div>

        {/* Toolbar Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-tertiary)',
              padding: 2,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
            }}
          >
            <button
              onClick={() => setViewMode('canvas')}
              className="btn btn-sm"
              style={{
                padding: '4px 8px',
                fontSize: '0.74rem',
                background: viewMode === 'canvas' ? 'var(--accent-cyan)' : 'transparent',
                color: viewMode === 'canvas' ? '#ffffff' : 'var(--text-muted)',
              }}
              title="Interactive Floor Plan CAD Grid"
            >
              <Grid size={13} />
              <span>CAD View</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className="btn btn-sm"
              style={{
                padding: '4px 8px',
                fontSize: '0.74rem',
                background: viewMode === 'cards' ? 'var(--accent-cyan)' : 'transparent',
                color: viewMode === 'cards' ? '#ffffff' : 'var(--text-muted)',
              }}
              title="Stacked Mobile Room Cards"
            >
              <LayoutList size={13} />
              <span>Cards</span>
            </button>
          </div>

          <button
            onClick={() => setSnapToGrid(!snapToGrid)}
            className="btn btn-secondary btn-sm"
            style={{
              borderColor: snapToGrid ? 'var(--accent-cyan)' : 'var(--border-color)',
              color: snapToGrid ? 'var(--accent-cyan)' : 'var(--text-main)',
              fontSize: '0.74rem',
              padding: '5px 8px',
            }}
          >
            <span>Snap Grid: {snapToGrid ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={handleAutoLayout}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '0.74rem', padding: '5px 8px' }}
          >
            <RotateCcw size={13} />
            <span>Align</span>
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              background: 'var(--bg-secondary)',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.76rem',
            }}
          >
            <span style={{ color: 'var(--text-dim)' }}>LOAD:</span>
            <strong style={{ color: 'var(--status-on)' }}>{activeLoadKw.toFixed(2)} kW</strong>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: Interactive CAD Canvas */}
      {viewMode === 'canvas' ? (
        <div
          ref={canvasRef}
          className="blueprint-frame blueprint-corners blueprint-grid-bg"
          style={{
            width: '100%',
            minHeight: 650,
            position: 'relative',
            borderRadius: 'var(--radius-lg)',
            overflow: 'auto',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-primary)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ minWidth: 760, minHeight: 640, position: 'relative' }}>
            {/* Power Conduit Lines */}
            <svg
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 2,
              }}
            >
              <circle cx="20" cy="20" r="7" fill="var(--accent-cyan)" />
              {zonesSummary.map(zone => {
                const isCut = zone.state === 'CUT';
                const roomCenterX = (zone.x || 40) + 20;
                const roomCenterY = (zone.y || 40) + 20;
                return (
                  <line
                    key={`conduit-${zone.id}`}
                    x1="20"
                    y1="20"
                    x2={roomCenterX}
                    y2={roomCenterY}
                    stroke={isCut ? 'rgba(220, 38, 38, 0.35)' : 'var(--accent-cyan)'}
                    strokeWidth={isCut ? '1.5' : '2.5'}
                    strokeDasharray={isCut ? '3, 4' : '6, 6'}
                    className={!isCut ? 'energy-conduit-active' : ''}
                  />
                );
              })}
            </svg>

            {/* CAD Blueprint Title Block */}
            <div
              style={{
                position: 'absolute',
                right: 16,
                bottom: 16,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 14px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
                zIndex: 10,
                pointerEvents: 'none',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <div style={{ color: 'var(--accent-cyan)', fontWeight: 800 }}>
                HOME ENERGY CAD // SHEET E-101
              </div>
              <div>
                SOC: {currentLevel.toFixed(0)}% (B1 {(b1Pct ?? currentLevel).toFixed(0)}% · B2{' '}
                {(b2Pct ?? currentLevel).toFixed(0)}%) | LOAD: {activeLoadKw.toFixed(2)} kW
              </div>
            </div>

            {/* CAD Compass */}
            <div
              style={{
                position: 'absolute',
                right: 18,
                top: 18,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                color: 'var(--accent-cyan)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                fontWeight: 700,
                zIndex: 10,
                pointerEvents: 'none',
              }}
            >
              <span>N</span>
              <Compass size={24} strokeWidth={2} />
            </div>

            {/* Render Each Zone Tile */}
            {zonesSummary.map(zone => {
              const isZone1 = zone.priority === 1;
              const isCut = zone.state === 'CUT';
              const isWarning = zone.state === 'WARNING';

              let stateClass = 'state-on';
              let statusText = 'ON (ACTIVE)';
              let StatusIcon = CheckCircle;
              let badgeBg = 'var(--status-on)';

              if (isCut) {
                stateClass = 'state-cut';
                statusText = 'CUT (SHED)';
                StatusIcon = Power;
                badgeBg = 'var(--status-cut)';
              } else if (isWarning) {
                stateClass = 'state-warning';
                statusText = 'WARNING';
                StatusIcon = AlertTriangle;
                badgeBg = 'var(--status-warning)';
              }

              const posX = zone.x ?? 40;
              const posY = zone.y ?? 40;
              const width = zone.width ?? 330;
              const height = zone.height ?? 240;

              const dimWidthMeters = (width / 60).toFixed(1);
              const dimHeightMeters = (height / 60).toFixed(1);

              return (
                <div
                  key={zone.id}
                  className={`blueprint-room ${stateClass}`}
                  style={{
                    left: posX,
                    top: posY,
                    width,
                    height,
                    borderWidth: 2,
                  }}
                  onMouseDown={e => handleMouseDownDrag(e, zone)}
                  onTouchStart={e => handleTouchStartDrag(e, zone)}
                >
                  {/* Room Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border-color)',
                      background: isCut
                        ? 'var(--status-cut-bg)'
                        : isWarning
                          ? 'var(--status-warning-bg)'
                          : 'var(--bg-tertiary)',
                      color: isCut
                        ? 'var(--status-cut)'
                        : isWarning
                          ? 'var(--status-warning)'
                          : 'var(--text-main)',
                      cursor: 'grab',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                      <Move size={14} />
                      <span
                        style={{
                          fontFamily: 'var(--font-heading)',
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                        }}
                      >
                        {zone.name}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          padding: '1px 5px',
                          borderRadius: 3,
                          color: isZone1 ? 'var(--status-on)' : 'var(--text-muted)',
                        }}
                      >
                        {isZone1 ? 'P1' : `P${zone.priority}`}
                      </span>

                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          padding: '2px 6px',
                          borderRadius: 3,
                          fontSize: '0.68rem',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          background: badgeBg,
                          color: '#ffffff',
                        }}
                      >
                        <StatusIcon size={10} />
                        {statusText}
                      </span>
                    </div>
                  </div>

                  {/* Room Metrics & Appliances */}
                  <div
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 6,
                        background: 'var(--bg-tertiary)',
                        padding: '7px 8px',
                        borderRadius: 'var(--radius-sm)',
                        textAlign: 'center',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-dim)' }}>
                          LOAD
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            color: isCut ? 'var(--status-cut)' : 'var(--text-main)',
                          }}
                        >
                          {isCut ? '0.00 kW' : `${zone.totalKw.toFixed(2)} kW`}
                        </div>
                      </div>

                      <div
                        style={{
                          borderLeft: '1px solid var(--border-color)',
                          borderRight: '1px solid var(--border-color)',
                        }}
                      >
                        <div style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-dim)' }}>
                          ENERGY
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            color: 'var(--accent-cyan)',
                          }}
                        >
                          {zone.periodKwh.toFixed(1)} kWh
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-dim)' }}>
                          COST
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            color: 'var(--solar-gold)',
                          }}
                        >
                          {zone.periodCost.toFixed(1)} {currency}
                        </div>
                      </div>
                    </div>

                    {/* Appliance chips */}
                    <div style={{ margin: '6px 0' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 3,
                        }}
                      >
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                          APPLIANCES ({zone.devices?.length || 0}):
                        </span>
                        <span
                          style={{
                            fontSize: '0.65rem',
                            color: 'var(--text-dim)',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {dimWidthMeters}m × {dimHeightMeters}m
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 60, overflowY: 'auto' }}>
                        {zone.devices && zone.devices.length > 0 ? (
                          zone.devices.map(d => (
                            <span
                              key={d.id}
                              style={{
                                background: isCut ? 'var(--status-cut-bg)' : 'var(--bg-secondary)',
                                border: `1px solid ${isCut ? 'var(--status-cut)' : 'var(--border-color)'}`,
                                padding: '2px 5px',
                                borderRadius: 3,
                                fontSize: '0.68rem',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                color: isCut ? 'var(--status-cut)' : 'var(--text-main)',
                              }}
                            >
                              {d.name} ({d.watts * d.quantity}W)
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontStyle: 'italic' }}>
                            None registered
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom threshold notice */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.68rem',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 600,
                        color: isCut ? 'var(--status-cut)' : 'var(--text-dim)',
                        paddingTop: 4,
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span>
                        {isZone1
                          ? 'VITAL: NEVER CUT'
                          : `CUT @ ${zone.cutOffPercent}% | RESTORE @ ${zone.restorePercent}%`}
                      </span>
                      {isCut && (
                        <span style={{ color: 'var(--status-cut)', fontWeight: 800 }}>[SHED]</span>
                      )}
                    </div>
                  </div>

                  {/* Corner Resize Handle */}
                  <div
                    className="room-resize-handle"
                    title="Drag or touch to resize"
                    onMouseDown={e => handleMouseDownResize(e, zone)}
                    onTouchStart={e => handleTouchStartResize(e, zone)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: Stacked Cards Layout */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {zonesSummary.map(zone => {
            const isCut = zone.state === 'CUT';
            const isWarning = zone.state === 'WARNING';

            let borderAccent = 'var(--status-on)';
            let statusText = 'ON (ACTIVE)';
            let badgeBg = 'var(--status-on)';

            if (isCut) {
              borderAccent = 'var(--status-cut)';
              statusText = 'CUT (POWER SHED)';
              badgeBg = 'var(--status-cut)';
            } else if (isWarning) {
              borderAccent = 'var(--status-warning)';
              statusText = 'WARNING';
              badgeBg = 'var(--status-warning)';
            }

            return (
              <div
                key={zone.id}
                className="card"
                style={{
                  borderLeft: `5px solid ${borderAccent}`,
                  background: isCut ? 'var(--status-cut-bg)' : 'var(--bg-card)',
                  padding: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>{zone.name}</h3>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        background: 'var(--bg-tertiary)',
                        padding: '2px 6px',
                        borderRadius: 3,
                      }}
                    >
                      P{zone.priority}
                    </span>
                  </div>

                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 4,
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 800,
                      background: badgeBg,
                      color: '#ffffff',
                    }}
                  >
                    {statusText}
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 6,
                    background: 'var(--bg-tertiary)',
                    padding: '8px',
                    borderRadius: 'var(--radius-sm)',
                    textAlign: 'center',
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.64rem', color: 'var(--text-dim)' }}>LOAD</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 800 }}>
                      {isCut ? '0.00 kW' : `${zone.totalKw.toFixed(2)} kW`}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.64rem', color: 'var(--text-dim)' }}>ENERGY</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                      {zone.periodKwh.toFixed(1)} kWh
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.64rem', color: 'var(--text-dim)' }}>COST</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 800, color: 'var(--solar-gold)' }}>
                      {zone.periodCost.toFixed(2)} {currency}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {zone.devices?.map(d => (
                    <span
                      key={d.id}
                      style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        padding: '2px 6px',
                        borderRadius: 3,
                        fontSize: '0.7rem',
                        fontWeight: 600,
                      }}
                    >
                      {d.name} ({d.watts * d.quantity}W)
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
