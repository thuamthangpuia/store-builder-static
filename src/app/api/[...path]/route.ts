import type { NextRequest } from 'next/server';
import { clientIp } from '@/lib/client-ip';
import { withoutPreviewCookie } from '@/lib/preview';

/**
 * Same-origin proxy to the Express API. The browser only talks to its own
 * host, so the API's host-only cookies land on the right store, and the API
 * learns which store this is from x-store-host (trusted because of the
 * internal key, which never reaches the browser).
 */
const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? '';
const DASHBOARD_HOST = process.env.DASHBOARD_HOST ?? 'app.localhost';

// Which API areas each kind of host may reach.
const DASHBOARD_PREFIXES = ['auth/staff', 'admin', 'platform', 'media'];
const STORE_PREFIXES = ['store', 'media'];
const ANY_HOST_PREFIXES = ['webhooks'];

const FORWARD_REQUEST_HEADERS = [
  'content-type',
  'cookie',
  'authorization',
  'x-requested-with',
  'x-cart-token',
  'x-razorpay-signature',
  'x-razorpay-event-id',
  'accept',
];
const FORWARD_RESPONSE_HEADERS = [
  'content-type',
  'content-disposition',
  'cache-control',
  // Redirects from the API: signed S3 download links, old /api/media paths to the CDN.
  'location',
  'x-cart-token',
  'etag',
  'last-modified',
  // noindex from the API in demo mode.
  'x-robots-tag',
];

async function handle(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join('/');
  const host = (req.headers.get('host') ?? '').split(':')[0]!.toLowerCase();
  const allowed = [
    ...ANY_HOST_PREFIXES,
    ...(host === DASHBOARD_HOST ? DASHBOARD_PREFIXES : STORE_PREFIXES),
  ];
  if (!allowed.some((p) => joined === p || joined.startsWith(`${p}/`))) {
    return Response.json({ message: 'Not found' }, { status: 404 });
  }

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value =
      name === 'cookie'
        ? // The storefront preview token stays out of the API's cookies.
          withoutPreviewCookie(req.headers.get(name))
        : req.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('x-store-host', host);
  headers.set('x-internal-key', INTERNAL_API_KEY);
  const ip = clientIp(req.headers);
  if (ip) headers.set('x-client-ip', ip);

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/${joined}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      { message: 'The store service is unavailable. Try again shortly.' },
      { status: 502 }
    );
  }

  const out = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  for (const cookie of upstream.headers.getSetCookie())
    out.append('set-cookie', cookie);

  // The browser authenticates with httpOnly cookies; don't hand tokens to page scripts.
  const isAuth = joined.startsWith('auth/') || joined.startsWith('store/auth/');
  if (
    isAuth &&
    upstream.headers.get('content-type')?.includes('application/json')
  ) {
    const data = (await upstream.json()) as Record<string, unknown>;
    delete data.accessToken;
    delete data.refreshToken;
    return Response.json(data, { status: upstream.status, headers: out });
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
