import Link from 'next/link';

/** A page this static demo leaves out, with what it does in the full demo. */
export function FullDemoNote({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <h1>{title}</h1>
      <p className="muted">{children}</p>
      <p className="muted">
        It needs the server, so it is available in the full demo only. This
        static demo covers the storefront, checkout, orders, products,
        categories and settings.
      </p>
      <Link href="/dashboard" className="btn btn-secondary">
        Back to the overview
      </Link>
    </div>
  );
}
