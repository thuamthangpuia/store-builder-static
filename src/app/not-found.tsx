export const metadata = { title: 'Not found' };

/** Reached for hosts with no store (or a suspended one) and unknown dashboard paths. */
export default function NotFound() {
  return (
    <div className="dash">
      <div className="closed">
        <div>
          <h1>Nothing here</h1>
          <p className="muted">
            There&apos;s no store at this address, or it has been taken offline.
          </p>
        </div>
      </div>
    </div>
  );
}
