'use client';

/** The store itself couldn't be loaded (its layout failed), so there is no store theme to use. */
export default function StoreLayoutError({ retry }: { retry: () => void }) {
  return (
    <div className="dash">
      <div className="closed">
        <div>
          <title>Something went wrong</title>
          <h1>This page couldn&apos;t load</h1>
          <p className="muted">Please wait a moment and try again.</p>
          <button type="button" className="btn" onClick={() => retry()}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
