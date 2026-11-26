/*
 * The static demo: one store (Kadam Footwear) under /store, its dashboard
 * under /dashboard, both answered in the browser (lib/backend). The site
 * may live under a base path, e.g. /<repo> on GitHub Pages.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** A path for a plain <a href> or <img src>; next/link adds the base path itself. */
export function withBase(path: string): string {
  return `${BASE_PATH}${path}`;
}

/** A path on the store ("/products") under the storefront's prefix. */
export function shopPath(path: string): string {
  return path === '/' ? '/store' : `/store${path}`;
}
