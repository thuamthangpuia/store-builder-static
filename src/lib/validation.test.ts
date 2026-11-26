import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkEmail,
  checkPhone,
  checkPincode,
  checkRequired,
} from './validation.ts';

test('PIN code: 6 digits, not starting with 0', () => {
  assert.equal(checkPincode('560038'), null);
  assert.equal(checkPincode(' 110001 '), null);
  assert.equal(checkPincode(''), 'Enter your PIN code');
  for (const bad of ['56003', '5600381', '060038', '56OO38'])
    assert.equal(checkPincode(bad), 'Enter a 6-digit PIN code', bad);
});

test('phone: Indian 10-digit mobile, with or without +91/0', () => {
  for (const ok of [
    '9876543210',
    '98765 43210',
    '+91 98765 43210',
    '+919876543210',
    '09876543210',
    '919876543210',
    '98765-43210',
  ])
    assert.equal(checkPhone(ok, true), null, ok);
  for (const bad of ['12345', '5876543210', '98765432101', '+1 2025550123'])
    assert.match(checkPhone(bad, true)!, /10-digit/, bad);
  assert.equal(checkPhone('', true), 'Enter your mobile number');
  assert.equal(checkPhone('  ', false), null);
});

test('email', () => {
  assert.equal(checkEmail('a@b.in'), null);
  assert.equal(checkEmail(' shopper@example.com '), null);
  assert.equal(checkEmail(''), 'Enter your email address');
  for (const bad of ['a@b', 'ab.in', 'a b@c.in', '@c.in'])
    assert.match(checkEmail(bad)!, /like name@example.com/, bad);
});

test('required', () => {
  assert.equal(checkRequired('x', 'Enter it'), null);
  assert.equal(checkRequired('  ', 'Enter it'), 'Enter it');
});
