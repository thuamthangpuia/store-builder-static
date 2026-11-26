'use client';

/** A dashboard page failed to render. */
export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <div className="closed">
      <div>
        <title>Something went wrong · Store Builder</title>
        <h1>This page couldn&apos;t load</h1>
        <p className="muted">Please wait a moment and try again.</p>
        <button type="button" className="btn" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </div>
  );
}
