import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { addDaysToDateString, computeInclusiveDays } from './dateRange.ts';

describe('dateRange utilities', () => {
  test('computeInclusiveDays calculates inclusive calendar day count', () => {
    assert.equal(computeInclusiveDays('2026-12-01', '2026-12-01'), 1);
    assert.equal(computeInclusiveDays('2026-11-26', '2026-12-09'), 14);
    assert.equal(computeInclusiveDays('2026-12-10', '2026-12-01'), 1);
  });

  test('addDaysToDateString shifts dates across month boundaries', () => {
    assert.equal(addDaysToDateString('2026-12-09', -13), '2026-11-26');
  });
});
