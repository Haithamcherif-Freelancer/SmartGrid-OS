import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { StoreRepository } from '../data/storeRepository';
import { EnergySimulator } from './energySimulator';

function createTempRepo() {
  const file = path.join(os.tmpdir(), `sg-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  return {
    repo: new StoreRepository(file),
    cleanup: () => {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    },
  };
}

describe('EnergySimulator Integration', () => {
  test('Dual-battery telemetry computes B1/B2 balancing, solar irradiance, and load shedding', () => {
    const { repo, cleanup } = createTempRepo();
    try {
      const sim = new EnergySimulator(repo);
      sim.setSimHour(13);
      sim.setWeather(1.0);
      sim.setBatteryCharge(25, 'primary');
      const t = sim.tick(false);

      assert.ok(t.solar.generationW > 4000, 'Expected sunny midday solar > 4000 W');
      assert.equal(t.batteryBank.primaryPct, 25);
      // At 25% primary SoC, Priority 2, 3, 4 zones (cutOff 30, 40, 60) should be CUT
      const vital = t.zones.find(z => z.priority === 1);
      const hvac = t.zones.find(z => z.priority === 4);
      assert.equal(vital?.isActive, true);
      assert.equal(hvac?.isActive, false);
    } finally {
      cleanup();
    }
  });

  test('P2P energy deduction lowers battery level and respects reserve', () => {
    const { repo, cleanup } = createTempRepo();
    try {
      const sim = new EnergySimulator(repo);
      const home = repo.getActiveHome();
      const before = home.level;

      const okRes = sim.deductEnergyFromHome(home, 2.0);
      assert.equal(okRes.ok, true);
      assert.ok(home.level < before);

      const failRes = sim.deductEnergyFromHome(home, 50.0);
      assert.equal(failRes.ok, false);
    } finally {
      cleanup();
    }
  });
});
