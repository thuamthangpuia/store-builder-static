import 'server-only';
import { cache } from 'react';
import { cookies, headers as requestHeaders } from 'next/headers';
import { clientIp } from './client-ip';
import { notFound } from 'next/navigation';
import { PREVIEW_COOKIE, withoutPreviewCookie } from './preview';
import type { StoreLayout, Template } from './sections';
import type { StoreInfo } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? '';

export class ServerApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

/**
 * Server-side call to the API for a store host, with the shopper's cookies
 * (minus the preview cookie, which only ever goes as x-preview-token).
 */
export async function storeApi<T>(
  host: string,
  path: string,
  opts: { previewToken?: string } = {}
): Promise<T> {
  const jar = await cookies();
  const headers: Record<string, string> = {
    'x-store-host': host,
    'x-internal-key': INTERNAL_API_KEY,
    cookie: withoutPreviewCookie(jar.toString()),
  };
  if (opts.previewToken) headers['x-preview-token'] = opts.previewToken;
  const ip = clientIp(await requestHeaders());
  if (ip) headers['x-client-ip'] = ip;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers,
      cache: 'no-store',
    });
  } catch {
    throw new ServerApiError(502, 'The store service is unavailable');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new ServerApiError(res.status, body.message ?? res.statusText);
  }
  return (await res.json()) as T;
}

/** Like storeApi, but a 404 or 403 comes back as null (unknown store, product, page). */
export async function storeApiOrNull<T>(
  host: string,
  path: string
): Promise<T | null> {
  try {
    return await storeApi<T>(host, path);
  } catch (err) {
    if (
      err instanceof ServerApiError &&
      (err.status === 404 || err.status === 403)
    )
      return null;
    throw err;
  }
}

/**
 * The store's bootstrap data (name, categories, pages...), fetched once per
 * request however many server components ask for it.
 */
export const getStore = cache((host: string) =>
  storeApiOrNull<StoreInfo>(host, '/store')
);

/** The store for this host, or the not-found page (unknown or suspended store). */
export async function requireStore(host: string): Promise<StoreInfo> {
  const store = await getStore(host);
  if (!store) notFound();
  return store;
}

/** The preview token from the preview cookie, if any (unverified). */
export async function previewToken(): Promise<string | undefined> {
  return (await cookies()).get(PREVIEW_COOKIE)?.value || undefined;
}

/**
 * One page template's layout, once per request (the storefront layout and
 * the page share it). In preview mode (the preview cookie is set) it asks
 * the API for the draft; if the API refuses the token (401 expired/invalid,
 * 403 another store's) it falls back to the published layout and marks it
 * `previewRefused`, so the page shows the live site with a notice instead of
 * an error. Null for an unknown store.
 */
export const getLayout = cache(
  async (host: string, template: Template): Promise<StoreLayout | null> => {
    const path = `/store/layout/${template}`;
    const token = await previewToken();
    if (token) {
      try {
        return await storeApi<StoreLayout>(host, path, { previewToken: token });
      } catch (err) {
        if (
          !(err instanceof ServerApiError) ||
          (err.status !== 401 && err.status !== 403)
        )
          throw err;
      }
      const published = await storeApiOrNull<StoreLayout>(host, path);
      return published && { ...published, previewRefused: true };
    }
    return storeApiOrNull<StoreLayout>(host, path);
  }
);

/** getLayout, or the not-found page. */
export async function requireLayout(
  host: string,
  template: Template
): Promise<StoreLayout> {
  const layout = await getLayout(host, template);
  if (!layout) notFound();
  return layout;
}
