import { money } from './format.ts';
import { INDIAN_STATES } from './india.ts';
import type { ProductDetail } from './types.ts';

/**
 * The product page's delivery line, e.g. "Free shipping over ₹1,999, else
 * ₹69–₹99", or with a lower threshold in the store's state "Free shipping
 * over ₹999 in Karnataka, ₹1,499 elsewhere".
 */
export function shippingText(
  s: NonNullable<ProductDetail['shipping']>
): string {
  if (s.max === 0) return 'Free shipping';
  const cost =
    s.min === s.max ? money(s.max) : `${money(s.min)}–${money(s.max)}`;
  const state = s.state ? INDIAN_STATES[s.state] : undefined;
  if (s.localFreeAbove !== null && state)
    return `Free shipping over ${money(s.localFreeAbove)} in ${state}, ${
      s.freeAbove !== null ? `${money(s.freeAbove)} elsewhere` : `else ${cost}`
    }`;
  if (s.freeAbove !== null)
    return `Free shipping over ${money(s.freeAbove)}, else ${cost}`;
  return s.min === 0 ? `Shipping up to ${money(s.max)}` : `Shipping ${cost}`;
}
