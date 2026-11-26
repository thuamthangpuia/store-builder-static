import Link from 'next/link';

export const metadata = { title: 'Account' };

/** Shopper accounts need the server: a note instead. */
export default function AccountPage() {
  return (
    <div className="wrap closed">
      <div>
        <h1>Accounts are in the full demo</h1>
        <p className="muted">
          There, shoppers sign in to see past orders and ask for returns. This
          static demo checks out as a guest: your order&apos;s page opens right
          after checkout, and the store owner sees it in the dashboard.
        </p>
        <Link href="/store/products" className="btn">
          Keep shopping
        </Link>
      </div>
    </div>
  );
}
