import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSTEGBill, calculateSTEGNetSummary } from './billing';

describe('STEG Progressive Tariff Calculator', () => {
  test('0 kWh consumed -> 0 bill', () => {
    const bill = calculateSTEGBill(0);
    assert.equal(bill.totalKwh, 0);
    assert.equal(bill.totalMillimes, 0);
    assert.equal(bill.totalTND, 0);
    assert.equal(bill.tranches.length, 0);
  });

  test('Tranche 1 (0-50 kWh): 40 kWh @ 62 millimes/kWh', () => {
    const bill = calculateSTEGBill(40);
    assert.equal(bill.totalMillimes, 2480);
    assert.equal(bill.totalTND, 2.48);
    assert.equal(bill.tranches.length, 1);
  });

  test('Tranche 3c (301-500 kWh): 350 kWh = 64.350 TND', () => {
    const bill = calculateSTEGBill(350);
    assert.equal(bill.totalMillimes, 64350);
    assert.equal(bill.totalTND, 64.35);
    assert.equal(bill.tranches.length, 5);
  });

  test('Tranche 3d (>500 kWh): 600 kWh = 157.400 TND', () => {
    const bill = calculateSTEGBill(600);
    assert.equal(bill.totalMillimes, 157400);
    assert.equal(bill.totalTND, 157.4);
    assert.equal(bill.tranches.length, 6);
  });

  test('STEG Net Savings Summary offsets solar & P2P revenue', () => {
    const summary = calculateSTEGNetSummary(350, 200, 10);
    assert.equal(summary.grossBill.totalTND, 64.35);
    assert.equal(summary.netGridImportKwh, 150);
    assert.equal(summary.netGridBill.totalTND, 16.7);
    assert.equal(summary.solarSavingsTND, 47.65);
    assert.equal(summary.netPayableOrProfitTND, 6.7);
  });
});
