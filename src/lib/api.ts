'use client';

import { ApiError } from './api-error';
import { handle } from './backend/routes';

export { ApiError };

type Options = { method?: string; body?: unknown; form?: FormData };

/**
 * Browser-side API helper. In this static demo there is no server: calls
 * are answered in the browser by ./backend (the demo data in localStorage).
 */
export async function api<T = unknown>(
  path: string,
  opts: Options = {}
): Promise<T> {
  const hasBody = opts.form !== undefined || opts.body !== undefined;
  // A JSON round trip, as over the network: callers get plain copies.
  const body =
    opts.body === undefined ? undefined : JSON.parse(JSON.stringify(opts.body));
  return (await handle(
    opts.method ?? (hasBody ? 'POST' : 'GET'),
    path,
    body,
    opts.form
  )) as T;
}

/** First field error from a validation 400, else the message. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    const d = err.details as
      { path?: (string | number)[] | string; message?: string }[] | undefined;
    if (Array.isArray(d) && d[0]?.message) {
      const p = d[0].path;
      const field = Array.isArray(p) ? p.join('.') : p;
      return field ? `${field}: ${d[0].message}` : d[0].message;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}
