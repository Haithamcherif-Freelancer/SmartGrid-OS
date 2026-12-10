import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeZoneHysteresisState,
  summarizeLoadShedding,
} from './loadShedding';
import { Zone } from '../types';

describe('Load Shedding & Hysteresis Rule Engine', () => {
  test('Vital P1 zone is never cut even at 0% battery', () => {
    const state = computeZoneHysteresisState(
      { priority: 1, cutOffPercent: 0, restorePercent: 0 },
      0,
      'ON'
    );
    assert.equal(state, 'ON');
  });

  test('Hysteresis band prevents chattering between cut-off and restore', () => {
    const zone = { priority: 4, cutOffPercent: 60, restorePercent: 70 };
    assert.equal(computeZoneHysteresisState(zone, 65, 'ON'), 'WARNING');
    assert.equal(computeZoneHysteresisState(zone, 59, 'WARNING'), 'CUT');
    assert.equal(computeZoneHysteresisState(zone, 65, 'CUT'), 'CUT');
    assert.equal(computeZoneHysteresisState(zone, 70, 'CUT'), 'ON');
  });

  test('Summary reflects warning and critical states', () => {
    const zones: Zone[] = [
      { id: 'z1', name: 'Vital', priority: 1, cutOffPercent: 0, restorePercent: 0, color: '#10b981', x: 0, y: 0, width: 250, height: 200, devices: [] },
      { id: 'z2', name: 'HVAC', priority: 2, cutOffPercent: 60, restorePercent: 70, color: '#ef4444', x: 0, y: 0, width: 250, height: 200, devices: [] },
    ];
    const summary = summarizeLoadShedding(zones, { z1: 'ON', z2: 'CUT' });
    assert.equal(summary.level, 3);
    assert.deepEqual(summary.cutZones, ['HVAC']);
  });
});
