import { LoadSheddingSummary, Zone, ZoneOperationalState } from '../types';

/**
 * Hysteresis-protected zone state evaluation (prevents relay chattering at threshold boundaries).
 */
export function computeZoneHysteresisState(
  zone: Pick<Zone, 'priority' | 'cutOffPercent' | 'restorePercent'>,
  batteryLevelPct: number,
  prevState: ZoneOperationalState | null = null
): ZoneOperationalState {
  if (zone.priority === 1 || zone.cutOffPercent <= 0) {
    return 'ON';
  }

  const current = prevState ?? 'ON';

  if (current === 'CUT') {
    return batteryLevelPct >= zone.restorePercent ? 'ON' : 'CUT';
  }

  if (batteryLevelPct <= zone.cutOffPercent) {
    return 'CUT';
  }

  if (batteryLevelPct <= zone.cutOffPercent + 10) {
    return 'WARNING';
  }

  return 'ON';
}

/**
 * Summarize load-shedding severity across arbitrary dynamic zones.
 */
export function summarizeLoadShedding(
  zones: Zone[],
  states: Record<string, ZoneOperationalState>
): LoadSheddingSummary {
  const activeZones: string[] = [];
  const cutZones: string[] = [];
  const warningZones: string[] = [];

  for (const z of zones) {
    const st = states[z.id] ?? 'ON';
    if (st === 'CUT') cutZones.push(z.name);
    else if (st === 'WARNING') {
      warningZones.push(z.name);
      activeZones.push(z.name);
    } else {
      activeZones.push(z.name);
    }
  }

  const totalNonVital = Math.max(0, zones.filter(z => z.priority > 1).length);
  const cutCount = cutZones.length;

  if (cutCount === 0 && warningZones.length === 0) {
    return {
      level: 0,
      activeZones,
      cutZones,
      warningZones,
      message: 'All zones active — System nominal',
      color: 'green',
    };
  }

  if (cutCount === 0 && warningZones.length > 0) {
    return {
      level: 1,
      activeZones,
      cutZones,
      warningZones,
      message: `Pre-shed warning on ${warningZones.join(', ')} — Approaching cut-off band`,
      color: 'yellow',
    };
  }

  if (totalNonVital > 0 && cutCount >= totalNonVital) {
    return {
      level: 3,
      activeZones,
      cutZones,
      warningZones,
      message: `CRITICAL — Only vital circuit(s) active. Disconnected: ${cutZones.join(', ')}`,
      color: 'red',
    };
  }

  return {
    level: cutCount >= 2 ? 2 : 1,
    activeZones,
    cutZones,
    warningZones,
    message: `Conservation active — Shed: ${cutZones.join(', ')}`,
    color: cutCount >= 2 ? 'orange' : 'yellow',
  };
}
