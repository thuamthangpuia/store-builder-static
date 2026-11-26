'use client';

import { useEffect } from 'react';
import { PREVIEW_EXIT, PREVIEW_PARAM } from '@/lib/preview';

const EXIT_HREF = `?${PREVIEW_PARAM}=${PREVIEW_EXIT}`;

/**
 * Fixed bar shown while previewing draft changes. "Exit preview" is a plain
 * link (a full page load, not client navigation) so the proxy clears the
 * preview cookie and redirects back to this page without it.
 */
export function PreviewBar() {
  return (
    <div className="preview-bar" role="region" aria-label="Preview mode">
      <span>
        <strong>Preview</strong> — changes aren&apos;t live yet
      </span>
      <a href={EXIT_HREF} className="preview-exit">
        Exit preview
      </a>
    </div>
  );
}

/**
 * Shown when the API refused the preview token (expired, or for another
 * store): the page shows the live site, and this clears the stale cookie in
 * the background so later pages don't keep trying.
 */
export function PreviewEnded() {
  useEffect(() => {
    fetch(`/${EXIT_HREF}`, {
      redirect: 'manual',
      cache: 'no-store',
      credentials: 'same-origin',
    }).catch(() => {});
  }, []);
  return (
    <div className="preview-ended" role="status">
      This preview link has expired or isn&apos;t for this store, so you&apos;re
      seeing the live site.
    </div>
  );
}
