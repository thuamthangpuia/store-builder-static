'use client';

/** A storefront page failed (e.g. the API was busy): shown inside the store's own header, footer and theme. */
export default function StoreError({ retry }: { retry: () => void }) {
  return (
    <div className="wrap closed">
      <div>
        <title>Something went wrong</title>
        <h1>This page couldn&apos;t load</h1>
        <p className="muted">Please wait a moment and try again.</p>
        <button type="button" className="btn" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </div>
  );
}
