/*
 * Storefront preview mode (the site editor's draft view).
 *
 * - Entry: any storefront URL with `?preview=<token>` (a token from
 *   POST /admin/site/preview-token). The proxy stores the token in the
 *   PREVIEW_COOKIE cookie and redirects to the same URL without the query
 *   parameter, so links inside the store keep previewing.
 * - Exit: any storefront URL with `?preview=exit` clears the cookie.
 * - The token is only ever sent to the API as `x-preview-token` on layout
 *   requests (lib/api-server.ts). The web app never checks it: the API does,
 *   and a 401/403 there ends the preview.
 *
 * This module is shared by the proxy and server code, so it must not import
 * anything server-only.
 */

export const PREVIEW_COOKIE = 'sb_preview';
export const PREVIEW_PARAM = 'preview';
export const PREVIEW_EXIT = 'exit';

/** The API issues 30-minute tokens; the cookie never outlives that. */
const MAX_AGE_SECONDS = 30 * 60;

/** A JWT's shape (three base64url parts) and a sane size; nothing more. */
export function looksLikeToken(value: string): boolean {
  return (
    value.length <= 2048 &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(value)
  );
}

/**
 * How long to keep the cookie: until the token's `exp`, read WITHOUT
 * verifying it (only to size the cookie; the API verifies). Capped at 30
 * minutes, and 0 for a token that has already expired.
 */
export function previewMaxAge(token: string, now = Date.now()): number {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    if (typeof exp === 'number' && Number.isFinite(exp)) {
      const left = Math.floor(exp - now / 1000);
      return Math.max(0, Math.min(MAX_AGE_SECONDS, left));
    }
  } catch {
    // Not decodable: fall through to the cap; the API will refuse it anyway.
  }
  return MAX_AGE_SECONDS;
}

/**
 * A Cookie request header without the preview cookie, so the token never
 * reaches the API as a cookie (only as x-preview-token, where intended).
 */
export function withoutPreviewCookie(header: string | null): string {
  if (!header) return '';
  return header
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '' && !part.startsWith(`${PREVIEW_COOKIE}=`))
    .join('; ');
}
