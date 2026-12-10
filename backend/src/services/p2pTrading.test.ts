import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAvailableSurplusKwh,
  calculateEarnings,
  checkP2PTrigger,
  estimateRuntime,
  getP2PAdvisorRecommendation,
} from './p2pTrading';
import { createDefaultSeed } from '../data/storeRepository';

describe('P2P Energy Trading & Advisor', () => {
  test('checkP2PTrigger triggers at or above threshold', () => {
    assert.equal(checkP2PTrigger(89.9, 90), false);
    assert.equal(checkP2PTrigger(90, 90), true);
  });

  test('calculateEarnings & estimateRuntime compute accurately', () => {
    const e = calculateEarnings(5, 0.45);
    assert.equal(e.totalTND, 2.25);
    assert.equal(estimateRuntime(50, 12, 2000), 180);
    assert.equal(estimateRuntime(50, 12, 0), Infinity);
  });

  test('Surplus respects reserve buffer & advisor recommends sell when high', () => {
    const home = createDefaultSeed().homes[0];
    home.capacity = 20;
    home.level = 80;
    home.reserve = 30;
    assert.equal(calculateAvailableSurplusKwh(home), 10);
    assert.equal(getP2PAdvisorRecommendation(home).type, 'sell');

    home.level = 32;
    assert.equal(getP2PAdvisorRecommendation(home).type, 'keep');
  });
});
