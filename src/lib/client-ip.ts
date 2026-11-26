import { isIP } from 'node:net';

/**
 * The shopper's IP address, for the API's per-client rate limits.
 *
 * In production the load balancer (or nginx) in front of this app appends the
 * address it saw to X-Forwarded-For, so the rightmost entry is the one we can
 * trust; anything to its left came from the client and may be made up. With
 * no proxy in front (local development) there is no header and this returns
 * null, and the API falls back to limiting by this server's own address.
 */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get('x-forwarded-for');
  if (!forwarded) return null;
  const last = forwarded.split(',').at(-1)?.trim() ?? '';
  return isIP(last) ? last : null;
}
