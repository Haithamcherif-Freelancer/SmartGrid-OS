import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { computeCalculations } from './calculations.ts';
import type { Home } from '../types/index.ts';

const sampleHome: Home = {
  id: 'home-1',
  name: 'Test Villa',
  capacity: 20,
  level: 50,
  maxCharge: 95,
  reserve: 30,
  sellPrice: 0.45,
  gridPrice: 0.28,
  currency: 'TND',
  solarKwp: 6,
  sunHours: 5.5,
  walletBalance: 12,
  batteries: [],
  zones: [
    {
      id: 'z1',
      name: 'Vital',
      priority: 1,
      cutOffPercent: 0,
      restorePercent: 0,
      color: '#10b981',
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      devices: [{ id: 'd1', name: 'Router', watts: 100, quantity: 1, hoursPerDay: 24 }],
    },
    {
      id: 'z2',
      name: 'HVAC',
      priority: 3,
      cutOffPercent: 55,
      restorePercent: 65,
      color: '#f59e0b',
      x: 220,
      y: 0,
      width: 200,
      height: 200,
      devices: [{ id: 'd2', name: 'AC', watts: 2000, quantity: 1, hoursPerDay: 5 }],
    },
  ],
};

describe('computeCalculations', () => {
  test('returns safe defaults when home is undefined', () => {
    const res = computeCalculations(undefined, null, 7, false);
    assert.equal(res.capacity, 0);
    assert.equal(res.zonesSummary.length, 0);
  });

  test('excludes CUT zone load from active totals while preserving nominal load', () => {
    const res = computeCalculations(sampleHome, null, 1, false);
    assert.equal(res.totalNominalWatts, 2100);
    assert.equal(res.totalActiveWatts, 100);
    assert.equal(res.zonesSummary[0].state, 'ON');
    assert.equal(res.zonesSummary[1].state, 'CUT');
    assert.equal(res.availableSellKwh, 4);
  });
});
