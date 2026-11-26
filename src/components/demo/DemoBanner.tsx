'use client';

import { withBase } from '@/lib/demo';
import { resetDb } from '@/lib/backend/db';

/** The static demo's notice, above the landing page, the store and the dashboard. */
export function DemoBanner() {
  return (
    <div className="demo-banner" role="note">
      Static demo — runs entirely in your browser; nothing is sent anywhere.{' '}
      <button
        type="button"
        className="demo-reset"
        onClick={() => {
          resetDb();
          window.location.assign(withBase('/'));
        }}
      >
        Reset demo
      </button>
    </div>
  );
}
