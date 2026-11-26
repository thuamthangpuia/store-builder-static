import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="wrap closed">
      <div>
        <h1>Page not found</h1>
        <p className="muted">It may have moved or is no longer available.</p>
        <Link href="/" className="btn">
          Back to the shop
        </Link>
      </div>
    </div>
  );
}
