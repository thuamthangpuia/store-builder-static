import { notFound } from 'next/navigation';

// Also here, not only in not-found.tsx: the browser keeps the route's own title after hydrating.
export const metadata = { title: 'Page not found' };

/** Any other path on a store host: the store's own "Page not found", inside its header and footer. */
export default function UnknownStorePath() {
  notFound();
}
