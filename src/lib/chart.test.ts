import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisMoney, dayLabel, labelledDays, niceTicks } from './chart.ts';

test('niceTicks steps by 1, 2 or 5 × 10ⁿ from 0 to at least the max', () => {
  assert.deepEqual(niceTicks(0), [0]);
  assert.deepEqual(niceTicks(-5), [0]);
  assert.deepEqual(niceTicks(1000), [0, 500, 1000]);
  assert.deepEqual(niceTicks(100), [0, 50, 100]);
  assert.deepEqual(niceTicks(1_234_567), [0, 500_000, 1_000_000, 1_500_000]);
  assert.deepEqual(niceTicks(799_900), [0, 200_000, 400_000, 600_000, 800_000]);
  for (const max of [1, 7, 99, 12_345, 9_999_999]) {
    const t = niceTicks(max);
    assert.ok(t.at(-1)! >= max, `top covers ${max}`);
    assert.ok(t.length <= 6, `few lines for ${max}`);
  }
});

test('labelledDays counts back from the last day', () => {
  assert.deepEqual(labelledDays(30), [1, 8, 15, 22, 29]);
  assert.deepEqual(labelledDays(7), [6]);
  assert.deepEqual(labelledDays(0), []);
});

test('axisMoney and dayLabel are short', () => {
  assert.equal(axisMoney(0), '₹0');
  assert.equal(axisMoney(50_000), '₹500');
  assert.equal(axisMoney(150_000), '₹1.5K');
  assert.equal(axisMoney(20_000_000), '₹2L');
  assert.equal(dayLabel('2026-11-08'), '8 Nov');
});
