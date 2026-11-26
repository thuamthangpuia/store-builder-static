import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio, onColor } from './contrast.ts';

test('contrastRatio matches the WCAG reference values', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#000000'), 21);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
  // Kadam's old accent: under 4.5:1 with both black and white.
  assert.equal(contrastRatio('#d9481c', '#ffffff').toFixed(2), '4.29');
  assert.equal(contrastRatio('#d9481c', '#111111').toFixed(2), '4.40');
  // The seeded accents now pass AA with white text.
  assert.ok(contrastRatio('#c2410c', '#ffffff') >= 4.5);
  assert.ok(contrastRatio('#b4532a', '#ffffff') >= 4.5);
});

test('onColor picks the text colour with more contrast', () => {
  assert.equal(onColor('#ffffff'), '#111111');
  assert.equal(onColor('#000000'), '#ffffff');
  assert.equal(onColor('#c2410c'), '#ffffff');
  assert.equal(onColor('#fde047'), '#111111');
  // YIQ brightness (the old rule) chose white here; black has more contrast.
  assert.equal(onColor('#d9481c'), '#111111');
});
