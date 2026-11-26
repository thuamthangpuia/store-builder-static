import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shippingText } from './shipping.ts';

const base = {
  min: 4900,
  max: 9900,
  freeAbove: null,
  localFreeAbove: null,
  state: '29',
};

test('shippingText keeps a lower threshold in the store state', () => {
  // Acme: ₹999 in Karnataka, ₹1,499 elsewhere.
  assert.equal(
    shippingText({ ...base, freeAbove: 149900, localFreeAbove: 99900 }),
    'Free shipping over ₹999.00 in Karnataka, ₹1,499.00 elsewhere'
  );
  assert.equal(
    shippingText({ ...base, localFreeAbove: 99900 }),
    'Free shipping over ₹999.00 in Karnataka, else ₹49.00–₹99.00'
  );
  // No state on file: the everywhere threshold only.
  assert.equal(
    shippingText({
      ...base,
      freeAbove: 149900,
      localFreeAbove: 99900,
      state: null,
    }),
    'Free shipping over ₹1,499.00, else ₹49.00–₹99.00'
  );
});

test('shippingText without a local threshold', () => {
  assert.equal(shippingText({ ...base, max: 0, min: 0 }), 'Free shipping');
  assert.equal(
    shippingText({ ...base, min: 6900, freeAbove: 199900 }),
    'Free shipping over ₹1,999.00, else ₹69.00–₹99.00'
  );
  assert.equal(shippingText({ ...base, min: 0 }), 'Shipping up to ₹99.00');
  assert.equal(shippingText({ ...base, min: 9900 }), 'Shipping ₹99.00');
});
