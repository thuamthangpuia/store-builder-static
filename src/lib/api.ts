'use client';

/** Browser-side API helper: same-origin /api proxy, cookies included, CSRF header set. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
    public code?: string
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; form?: FormData };

let refreshing: Promise<boolean> | null = null;

function refresh(path: string): Promise<boolean> {
  const refreshPath = path.startsWith('/store')
    ? '/store/auth/refresh'
    : '/auth/staff/refresh';
  refreshing ??= fetch(`/api${refreshPath}`, {
    method: 'POST',
    headers: { 'x-requested-with': 'store-builder' },
    credentials: 'same-origin',
  })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T = unknown>(
  path: string,
  opts: Options = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'x-requested-with': 'store-builder',
  };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const send = () =>
    fetch(`/api${path}`, {
      method: opts.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      credentials: 'same-origin',
    });

  let res = await send();
  // Access tokens last 15 minutes: refresh once and retry.
  if (res.status === 401 && !/\/(refresh|login|signup)$/.test(path)) {
    if (await refresh(path)) res = await send();
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as T & {
    message?: string;
    details?: unknown;
    code?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.message ?? `Request failed (${res.status})`,
      data.details,
      data.code
    );
  }
  return data;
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
