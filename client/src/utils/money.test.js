/**
 * Tests for the client-side money.js helpers.
 *
 * Uses node:test with ESM imports.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { priceToPaise, paiseToDisplay, sumPaise } from './money.js';

describe('priceToPaise', () => {
  it('"199.99" → 19999', () => {
    assert.equal(priceToPaise('199.99'), 19999);
  });

  it('"5" → 500 (no decimals)', () => {
    assert.equal(priceToPaise('5'), 500);
  });

  it('"10.5" → 1050 (one decimal)', () => {
    assert.equal(priceToPaise('10.5'), 1050);
  });

  it('"0.01" → 1 (minimum price)', () => {
    assert.equal(priceToPaise('0.01'), 1);
  });

  it('"0.10" → 10', () => {
    assert.equal(priceToPaise('0.10'), 10);
  });

  it('"99999.99" → 9999999 (maximum price)', () => {
    assert.equal(priceToPaise('99999.99'), 9999999);
  });

  it('three items at "0.10" summed in paise = 30 (no float error)', () => {
    const items = ['0.10', '0.10', '0.10'];
    const total = items.reduce((sum, p) => sum + priceToPaise(p), 0);
    assert.equal(total, 30);
  });

  // ── Error cases (Task 6a) ──────────────────────────────────────────────────
  it('throws on non-numeric string "abc"', () => {
    assert.throws(() => priceToPaise('abc'), /Invalid price/);
  });

  it('throws on empty string ""', () => {
    assert.throws(() => priceToPaise(''), /Invalid price/);
  });

  it('throws on too many decimals "1.999"', () => {
    assert.throws(() => priceToPaise('1.999'), /Invalid price/);
  });

  it('throws on negative "-1"', () => {
    assert.throws(() => priceToPaise('-1'), /Invalid price/);
  });

  it('throws on over 5 digits before decimal "100000"', () => {
    assert.throws(() => priceToPaise('100000'), /Invalid price/);
  });

  it('throws on non-string inputs', () => {
    assert.throws(() => priceToPaise(null), /Invalid price/);
    assert.throws(() => priceToPaise(undefined), /Invalid price/);
    assert.throws(() => priceToPaise(199.99), /Invalid price/);
    assert.throws(() => priceToPaise(true), /Invalid price/);
    assert.throws(() => priceToPaise({}), /Invalid price/);
  });
});

describe('paiseToDisplay', () => {
  it('19999 → "₹199.99"', () => {
    const result = paiseToDisplay(19999);
    assert.ok(result.includes('199.99'), `Expected "₹199.99" in "${result}"`);
    assert.ok(result.startsWith('₹'), `Expected ₹ prefix in "${result}"`);
  });

  it('100 → includes "1.00"', () => {
    const result = paiseToDisplay(100);
    assert.ok(result.includes('1.00'), `Expected "1.00" in "${result}"`);
  });

  it('0 → includes "0.00"', () => {
    const result = paiseToDisplay(0);
    assert.ok(result.includes('0.00'), `Expected "0.00" in "${result}"`);
  });
});

describe('sumPaise', () => {
  it('sums an array of paise values', () => {
    assert.equal(sumPaise([100, 200, 50]), 350);
  });

  it('empty array → 0', () => {
    assert.equal(sumPaise([]), 0);
  });

  it('single item', () => {
    assert.equal(sumPaise([19999]), 19999);
  });
});
