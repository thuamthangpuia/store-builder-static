/*
 * Checks for shopper forms (checkout), shown next to each field. The API
 * checks again; these only give clearer, earlier messages. Each returns an
 * error message, or null when the value is fine.
 */

import { PINCODE_PATTERN } from './india.ts';

export function checkRequired(value: string, message: string): string | null {
  return value.trim() ? null : message;
}

export function checkEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Enter your email address';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254
    ? null
    : 'Enter an email address like name@example.com';
}

/**
 * An Indian mobile number: 10 digits starting 6–9, optionally after +91, 91
 * or 0, with spaces or dashes anywhere.
 */
export function checkPhone(value: string, required: boolean): string | null {
  const v = value.trim();
  if (!v) return required ? 'Enter your mobile number' : null;
  const digits = v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits)
    ? null
    : 'Enter a 10-digit mobile number, e.g. 98765 43210';
}

export function checkPincode(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Enter your PIN code';
  return PINCODE_PATTERN.test(v) ? null : 'Enter a 6-digit PIN code';
}
