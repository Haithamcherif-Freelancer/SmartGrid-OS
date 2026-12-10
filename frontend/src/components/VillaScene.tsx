import { useMemo, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Grid, Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { ZoneSummary } from '../types';

export type CameraPreset = 'cutaway' | 'exterior' | 'top';

export interface NormalizedRoom {
  zone: ZoneSummary;
  cx: number;
  cz: number;
  w: number;
  d: number;
}

export function normalizeZonesToVilla(zones: ZoneSummary[]): NormalizedRoom[] {
  if (!zones.length) return [];
  const xs = zones.map(z => z.x || 0);
  const ys = zones.map(z => z.y || 0);
  const x2s = zones.map(z => (z.x || 0) + (z.width || 300));
  const y2s = zones.map(z => (z.y || 0) + (z.height || 220));

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(200, Math.max(...x2s) - minX);
  const spanY = Math.max(200, Math.max(...y2s) - minY);

  const targetW = 5.4;
  const targetD = 3.8;
  const scale = Math.min(targetW / spanX, targetD / spanY);
  const usedW = spanX * scale;
  const usedD = spanY * scale;

  return zones.map(z => {
    const rw = Math.max(0.9, (z.width || 300) * scale - 0.14);
    const rd = Math.max(0.8, (z.height || 220) * scale - 0.14);
    const rx = ((z.x || 0) - minX) * scale - usedW / 2 + rw / 2 + 0.07;
    const rz = ((z.y || 0) - minY) * scale - usedD / 2 + rd / 2 + 0.07;
    return { zone: z, cx: rx, cz: rz, w: rw, d: rd };
  });
}

function EnergyFlowStream({
  points,
  color,
  active,
  speed = 0.55,
  count = 4,
}: {
  points: [number, number, number][];
  color: string;
  active: boolean;
  speed?: number;
  count?: number;
}) {
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))),
    [points]
  );
  const particlesRef = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active) return;
    const tBase = clock.getElapsedTime() * speed;
    for (let i = 0; i < count; i++) {
      const mesh = particlesRef.current[i];
      if (!mesh) continue;
      const t = (tBase + i / count) % 1;
      const pos = curve.getPointAt(t);
      mesh.position.copy(pos);
    }
  });

  const linePoints = useMemo(
    () => curve.getPoints(28).map(p => [p.x, p.y, p.z] as [number, number, number]),
    [curve]
  );

  return (
    <group>
      <Line
        points={linePoints}
        color={active ? color : '#374151'}
        lineWidth={active ? 2 : 1}
        transparent
        opacity={active ? 0.45 : 0.15}
      />
      {active &&
        Array.from({ length: count }).map((_, idx) => (
          <mesh
            key={idx}
            ref={el => {
              particlesRef.current[idx] = el;
            }}
          >
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
    </group>
  );
}

function CameraController({ preset }: { preset: CameraPreset }) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const isAnimating = useRef(false);
  const targetPos = useRef(new THREE.Vector3(7.2, 5.8, 7.6));
  const targetLook = useRef(new THREE.Vector3(0, 0.5, 0));

  useEffect(() => {
    if (preset === 'cutaway') {
      targetPos.current.set(6.8, 5.4, 7.2);
      targetLook.current.set(0, 0.5, 0);
    } else if (preset === 'exterior') {
      targetPos.current.set(7.8, 3.6, 7.6);
      targetLook.current.set(0, 0.7, 0);
    } else {
      targetPos.current.set(0.01, 10.2, 0.8);
      targetLook.current.set(0, 0, 0);
    }
    isAnimating.current = true;
  }, [preset]);

  useFrame((_, delta) => {
    if (!isAnimating.current) return;
    const step = Math.min(1, delta * 5);
    camera.position.lerp(targetPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(targetPos.current) < 0.06) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      minDistance={4.2}
      maxDistance={16}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}

function PowerwallUnit({
  position,
  pct,
  label,
  isCharging,
  isDark,
}: {
  position: [number, number, number];
  pct: number;
  label: string;
  isCharging: boolean;
  isDark: boolean;
}) {
  const fillH = Math.max(0.04, (Math.min(100, Math.max(0, pct)) / 100) * 0.92);
  const ledColor =
    pct <= 25 ? '#f87171' : pct <= 40 ? '#fbbf24' : isCharging ? '#10b981' : '#38bdf8';

  return (
    <group position={position}>
      {/* Chassis */}
      <RoundedBox args={[0.38, 1.15, 0.62]} radius={0.04} smoothness={3} position={[0, 0.68, 0]}>
        <meshStandardMaterial
          color={isDark ? '#1e222b' : '#f8fafc'}
          roughness={0.3}
          metalness={0.25}
        />
      </RoundedBox>
      {/* LED Track */}
      <mesh position={[-0.195, 0.68, 0]}>
        <boxGeometry args={[0.02, 0.94, 0.08]} />
        <meshStandardMaterial color={isDark ? '#0b0c10' : '#cbd5e1'} />
      </mesh>
      {/* LED Fill */}
      <mesh position={[-0.205, 0.68 - 0.92 / 2 + fillH / 2, 0]}>
        <boxGeometry args={[0.022, fillH, 0.075]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.6} />
      </mesh>
      <Html position={[0, 1.48, 0]} center distanceFactor={10} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: isDark ? 'rgba(12,14,18,0.85)' : 'rgba(255,255,255,0.9)',
            color: isDark ? '#f3f4f6' : '#111317',
            border: `1px solid ${ledColor}`,
            borderRadius: 6,
            padding: '2px 6px',
            fontSize: '10px',
            fontFamily: 'JetBrains Mono, monospace',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
          }}
        >
          {label} {pct.toFixed(0)}%
        </div>
      </Html>
    </group>
  );
}

export interface VillaSceneProps {
  rooms: NormalizedRoom[];
  preset: CameraPreset;
  selectedZoneId: string | null;
  onSelectZone: (id: string) => void;
  b1Pct: number;
  b2Pct: number;
  liveSolarKw: number;
  liveNetKw: number;
  gridDrawKw: number;
  availableSellKwh: number;
  hasOpenP2P: boolean;
  simHour: number;
  weatherFactor: number;
  surgeW: number;
  isDark: boolean;
}

export function VillaScene({
  rooms,
  preset,
  selectedZoneId,
  onSelectZone,
  b1Pct,
  b2Pct,
  liveSolarKw,
  liveNetKw,
  gridDrawKw,
  availableSellKwh,
  hasOpenP2P,
  simHour,
  weatherFactor,
  surgeW,
  isDark,
}: VillaSceneProps) {
  const roofRef = useRef<THREE.Group>(null);
  const sunRef = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Group>(null);

  const isDaytime = simHour >= 6 && simHour <= 19.5;
  const isCloudy = weatherFactor < 0.7;
  const sunProgress = Math.max(0, Math.min(1, (simHour - 6) / 13.5));
  const sunAngle = sunProgress * Math.PI;
  const sunX = -Math.cos(sunAngle) * 7.5;
  const sunY = isDaytime ? Math.max(1.8, Math.sin(sunAngle) * 7.2) : 4.5;
  const sunZ = -3.2;

  useFrame(({ clock }, delta) => {
    if (roofRef.current) {
      const targetRoofY = preset === 'cutaway' ? 2.55 : preset === 'top' ? 3.5 : 1.32;
      roofRef.current.position.y = THREE.MathUtils.lerp(
        roofRef.current.position.y,
        targetRoofY,
        Math.min(1, delta * 5)
      );
    }
    if (sunRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 2) * 0.04;
      sunRef.current.scale.setScalar(pulse);
    }
    if (cloudRef.current && isCloudy) {
      cloudRef.current.position.x = Math.sin(clock.getElapsedTime() * 0.25) * 1.4;
    }
  });

  const isCharging = liveNetKw > 0.05;
  const isDischarging = liveNetKw < -0.05;
  const isP2PActive = availableSellKwh > 0.25 || hasOpenP2P;

  const solarIntensity = isDaytime ? (isCloudy ? 0.55 : 1.35) : 0.25;
  const wallColor = isDark ? '#1c202a' : '#e5e7eb';
  const slabColor = isDark ? '#11141b' : '#f1f5f9';
  const panelEmissive = Math.min(1.2, liveSolarKw * 0.22);

  return (
    <>
      <color attach="background" args={[isDark ? '#080a0f' : '#e8ecf2']} />
      <fog attach="fog" args={[isDark ? '#080a0f' : '#e8ecf2', 14, 28]} />

      <ambientLight intensity={isDark ? 0.55 : 0.85} />
      <directionalLight
        position={[sunX, sunY, sunZ]}
        intensity={solarIntensity}
        color={isDaytime ? (simHour < 8 || simHour > 17.5 ? '#fdba74' : '#fffbeb') : '#93c5fd'}
        castShadow
      />
      <pointLight position={[0, 3.2, 0]} intensity={isDark ? 0.7 : 0.35} color="#38bdf8" />

      <CameraController preset={preset} />

      {/* Sun / Moon Indicator Orb */}
      <mesh ref={sunRef} position={[sunX, sunY, sunZ]}>
        <sphereGeometry args={[isDaytime ? 0.38 : 0.26, 20, 20]} />
        <meshBasicMaterial color={isDaytime ? (isCloudy ? '#cbd5e1' : '#fbbf24') : '#93c5fd'} />
      </mesh>

      {/* Cloudy Weather Layer */}
      {isCloudy && isDaytime && (
        <group ref={cloudRef} position={[0, 4.1, -0.4]}>
          {[-1.2, 0, 1.3].map((cx, i) => (
            <mesh key={i} position={[cx, i === 1 ? 0.12 : 0, i % 2 === 0 ? 0.2 : -0.2]}>
              <sphereGeometry args={[0.62, 14, 14]} />
              <meshStandardMaterial
                color={isDark ? '#475569' : '#cbd5e1'}
                transparent
                opacity={0.55}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Architectural Floor Grid */}
      <Grid
        position={[0, 0, 0]}
        args={[24, 24]}
        cellSize={0.6}
        cellThickness={0.5}
        cellColor={isDark ? '#1e293b' : '#cbd5e1'}
        sectionSize={3}
        sectionThickness={1}
        sectionColor={isDark ? '#334155' : '#94a3b8'}
        fadeDistance={18}
        fadeStrength={1.2}
      />

      {/* Villa Foundation Plinth */}
      <RoundedBox args={[6.4, 0.18, 4.7]} radius={0.06} smoothness={3} position={[0, 0.09, 0]}>
        <meshStandardMaterial color={slabColor} roughness={0.6} metalness={0.15} />
      </RoundedBox>

      {/* Subtle Exterior Architectural Perimeter Glass/Walls */}
      <mesh position={[0, 0.65, -2.28]}>
        <boxGeometry args={[6.2, 1.0, 0.08]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.55} />
      </mesh>
      <mesh position={[-3.06, 0.65, 0]}>
        <boxGeometry args={[0.08, 1.0, 4.5]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.55} />
      </mesh>
      <mesh position={[3.06, 0.65, 0]}>
        <boxGeometry args={[0.08, 1.0, 4.5]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.35} />
      </mesh>

      {/* Dynamic Rooms Mapped Directly from activeHome.zones */}
      {rooms.map(({ zone, cx, cz, w, d }) => {
        const isSelected = selectedZoneId === zone.id;
        const state = zone.state || 'ON';
        const isCut = state === 'CUT';
        const isWarn = state === 'WARNING';

        const stateColor = isCut
          ? '#ef4444'
          : isWarn
            ? '#f59e0b'
            : zone.color || '#10b981';

        const floorColor = isCut
          ? isDark
            ? '#1f1215'
            : '#fee2e2'
          : isSelected
            ? stateColor
            : isDark
              ? '#17202e'
              : '#f8fafc';

        const deviceCount = Math.min(4, Math.max(1, zone.devices?.length || 1));

        return (
          <group
            key={zone.id}
            position={[cx, 0.19, cz]}
            onClick={e => {
              e.stopPropagation();
              onSelectZone(zone.id);
            }}
          >
            {/* Room Floor Pad */}
            <RoundedBox args={[w, 0.06, d]} radius={0.03} smoothness={2} position={[0, 0.03, 0]}>
              <meshStandardMaterial
                color={floorColor}
                emissive={isCut ? '#7f1d1d' : stateColor}
                emissiveIntensity={isCut ? 0.15 : isSelected ? 0.55 : 0.22}
                roughness={0.4}
              />
            </RoundedBox>

            {/* Translucent Room Walls */}
            <mesh position={[0, 0.38, 0]}>
              <boxGeometry args={[w, 0.68, d]} />
              <meshStandardMaterial
                color={stateColor}
                transparent
                opacity={isCut ? 0.07 : isSelected ? 0.24 : 0.13}
                roughness={0.2}
              />
            </mesh>

            {/* Top Glowing Status Frame */}
            <Line
              points={[
                [-w / 2, 0.72, -d / 2],
                [w / 2, 0.72, -d / 2],
                [w / 2, 0.72, d / 2],
                [-w / 2, 0.72, d / 2],
                [-w / 2, 0.72, -d / 2],
              ]}
              color={stateColor}
              lineWidth={isSelected ? 2.5 : 1.4}
            />

            {/* Appliance Load Pillars inside Room */}
            {Array.from({ length: deviceCount }).map((_, idx) => {
              const offsetX = (idx - (deviceCount - 1) / 2) * Math.min(0.32, w / (deviceCount + 1));
              const h = isCut ? 0.12 : 0.2 + ((idx % 2) * 0.1 + Math.min(0.25, zone.totalWatts / 3000));
              return (
                <mesh key={idx} position={[offsetX, 0.06 + h / 2, 0]}>
                  <boxGeometry args={[0.16, h, 0.16]} />
                  <meshStandardMaterial
                    color={isCut ? '#3f3f46' : stateColor}
                    emissive={isCut ? '#000000' : stateColor}
                    emissiveIntensity={isCut ? 0 : surgeW > 0 ? 1.1 : 0.65}
                  />
                </mesh>
              );
            })}

            {isSelected && (
              <Html position={[0, 0.98, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
                <div
                  style={{
                    background: isDark ? 'rgba(10,12,16,0.92)' : 'rgba(255,255,255,0.95)',
                    color: isDark ? '#f3f4f6' : '#111317',
                    border: `1.5px solid ${stateColor}`,
                    borderRadius: 8,
                    padding: '4px 8px',
                    fontSize: '11px',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
                  }}
                >
                  P{zone.priority} · {zone.name} ({(zone.totalWatts / 1000).toFixed(2)} kW)
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Liftable Solar Roof Assembly */}
      {preset !== 'top' && (
        <group ref={roofRef} position={[0, 2.55, 0]}>
          {/* Modern Flat Canopy Slab */}
          <RoundedBox args={[6.4, 0.12, 4.7]} radius={0.04} smoothness={2}>
            <meshStandardMaterial
              color={isDark ? '#181c24' : '#e2e8f0'}
              transparent
              opacity={preset === 'cutaway' ? 0.55 : 0.96}
              roughness={0.35}
              metalness={0.3}
            />
          </RoundedBox>
          {/* Tilted Solar Panel Array */}
          {[-1.7, 0, 1.7].map((px, i) => (
            <group key={i} position={[px, 0.24, -0.25]} rotation={[0.24, 0, 0]}>
              <mesh>
                <boxGeometry args={[1.45, 0.05, 2.7]} />
                <meshStandardMaterial
                  color="#0f294a"
                  emissive="#0284c7"
                  emissiveIntensity={panelEmissive}
                  roughness={0.18}
                  metalness={0.7}
                />
              </mesh>
              <Line
                points={[
                  [-0.72, 0.03, -1.35],
                  [0.72, 0.03, -1.35],
                  [0.72, 0.03, 1.35],
                  [-0.72, 0.03, 1.35],
                  [-0.72, 0.03, -1.35],
                ]}
                color="#38bdf8"
                lineWidth={1}
              />
            </group>
          ))}
        </group>
      )}

      {/* Dual Powerwall Storage Bank (B1 + B2) */}
      <PowerwallUnit
        position={[-3.42, 0, -0.7]}
        pct={b1Pct}
        label="B1"
        isCharging={isCharging}
        isDark={isDark}
      />
      <PowerwallUnit
        position={[-3.42, 0, 0.7]}
        pct={b2Pct}
        label="B2"
        isCharging={isCharging}
        isDark={isDark}
      />

      {/* STEG Utility Grid Pylon */}
      <group position={[-4.8, 0, -2.5]}>
        <mesh position={[0, 1.0, 0]}>
          <cylinderGeometry args={[0.07, 0.11, 2.0, 10]} />
          <meshStandardMaterial color={isDark ? '#475569' : '#64748b'} metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.85, 0]}>
          <boxGeometry args={[0.8, 0.08, 0.08]} />
          <meshStandardMaterial color={isDark ? '#475569' : '#64748b'} metalness={0.6} />
        </mesh>
        <mesh position={[0, 2.1, 0]}>
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshStandardMaterial
            color={gridDrawKw > 0.05 ? '#60a5fa' : '#475569'}
            emissive={gridDrawKw > 0.05 ? '#3b82f6' : '#000000'}
            emissiveIntensity={gridDrawKw > 0.05 ? 1.5 : 0}
          />
        </mesh>
        <Html position={[0, 2.45, 0]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: isDark ? 'rgba(12,14,18,0.82)' : 'rgba(255,255,255,0.9)',
              color: gridDrawKw > 0.05 ? '#60a5fa' : 'var(--text-dim)',
              border: '1px solid var(--border-color)',
              borderRadius: 6,
              padding: '2px 6px',
              fontSize: '9.5px',
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            GRID {gridDrawKw > 0.05 ? `${gridDrawKw.toFixed(1)} kW` : 'STANDBY'}
          </div>
        </Html>
      </group>

      {/* Neighbor P2P Microgrid Node */}
      <group position={[4.75, 0, 1.25]}>
        <RoundedBox args={[1.15, 0.85, 1.1]} radius={0.05} smoothness={2} position={[0, 0.43, 0]}>
          <meshStandardMaterial
            color={isDark ? '#1a1d26' : '#f1f5f9'}
            emissive={isP2PActive ? '#8b5cf6' : '#000000'}
            emissiveIntensity={isP2PActive ? 0.25 : 0}
            roughness={0.45}
          />
        </RoundedBox>
        <mesh position={[0, 0.96, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[0.92, 0.48, 4]} />
          <meshStandardMaterial color={isDark ? '#272c3a' : '#cbd5e1'} />
        </mesh>
        <Html position={[0, 1.5, 0]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: isDark ? 'rgba(12,14,18,0.82)' : 'rgba(255,255,255,0.9)',
              color: isP2PActive ? '#a78bfa' : 'var(--text-dim)',
              border: `1px solid ${isP2PActive ? 'rgba(167,139,250,0.6)' : 'var(--border-color)'}`,
              borderRadius: 6,
              padding: '2px 6px',
              fontSize: '9.5px',
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            P2P PEER {hasOpenP2P ? '· BID LIVE' : isP2PActive ? '· READY' : ''}
          </div>
        </Html>
      </group>

      {/* Animated Energy Conduits */}
      <EnergyFlowStream
        points={[
          [-1.5, preset === 'cutaway' ? 2.5 : 1.45, -0.3],
          [-2.8, 1.6, -0.3],
          [-3.4, 0.8, -0.3],
        ]}
        color="#fbbf24"
        active={liveSolarKw > 0.05}
        speed={0.4 + Math.min(0.8, liveSolarKw * 0.14)}
        count={4}
      />
      <EnergyFlowStream
        points={
          isCharging
            ? [
                [-3.2, 0.55, 0],
                [-2.4, 0.28, 0],
                [-1.4, 0.28, 0],
              ]
            : [
                [-3.2, 0.55, 0],
                [-2.1, 0.28, 0],
                [0, 0.28, 0],
              ]
        }
        color={isCharging ? '#10b981' : isDischarging ? '#38bdf8' : '#64748b'}
        active={isCharging || isDischarging}
        speed={0.65}
        count={3}
      />
      <EnergyFlowStream
        points={[
          [-4.8, 1.8, -2.5],
          [-4.0, 0.6, -1.8],
          [-3.4, 0.5, -0.8],
        ]}
        color="#60a5fa"
        active={gridDrawKw > 0.05}
        speed={0.7}
        count={3}
      />
      <EnergyFlowStream
        points={[
          [2.8, 0.32, 0.5],
          [3.8, 0.32, 0.9],
          [4.6, 0.45, 1.2],
        ]}
        color="#a78bfa"
        active={isP2PActive}
        speed={hasOpenP2P ? 0.9 : 0.45}
        count={hasOpenP2P ? 4 : 2}
      />
    </>
  );
}
