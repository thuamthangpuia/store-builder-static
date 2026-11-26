import Link from 'next/link';

export const metadata = { title: 'Not found' };

/** Any unknown path (served as 404.html). */
export default function NotFound() {
  return (
    <div className="dash">
      <div className="closed">
        <div>
          <h1>Nothing here</h1>
          <p className="muted">This page doesn&apos;t exist in the demo.</p>
          <Link href="/" className="btn">
            Back to the start
          </Link>
        </div>
      </div>
    </div>
  );
}
