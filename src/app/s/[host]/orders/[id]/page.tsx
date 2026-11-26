import Link from 'next/link';
import { storeApiOrNull } from '@/lib/api-server';
import { DASHBOARD_HOST, isDemo, siteUrl } from '@/lib/demo';
import { bytes, date, money, STATUS_LABELS } from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import type { ShopperOrder } from '@/lib/types';
import { PendingPayment } from '@/components/shop/PendingPayment';
import { CodConfirm, OrderReturns } from '@/components/shop/OrderActions';

type Props = {
  params: Promise<{ host: string; id: string }>;
  searchParams: Promise<{ t?: string }>;
};

export const metadata = { title: 'Your order' };

export default async function OrderPage({ params, searchParams }: Props) {
  const { host, id } = await params;
  const { t } = await searchParams;
  const tq = t ? `?t=${encodeURIComponent(t)}` : '';
  const order = await storeApiOrNull<ShopperOrder>(
    decodeURIComponent(host),
    `/store/orders/${encodeURIComponent(id)}${tq}`
  ).catch(() => null);

  if (!order) {
    return (
      <div className="wrap closed">
        <div>
          <h1>Order not found</h1>
          <p className="muted">
            Use the link in your confirmation email, or log in to your account.
          </p>
          <Link href="/account" className="btn">
            Go to my account
          </Link>
        </div>
      </div>
    );
  }

  const paid = order.paidAt !== null;
  // The thank-you is for the shopper arriving from checkout, not a visit weeks later.
  const paidToday =
    paid && Date.now() - new Date(order.paidAt!).getTime() < 86_400_000;
  const cod = order.paymentMethod === 'cod';
  const invoiceReady = paid || (cod && order.confirmedAt !== null);
  const addr = order.shippingAddress;
  const demo = await isDemo();

  return (
    <div className="wrap">
      <h1 className="page-title">
        Order #{order.number}{' '}
        <span className="tag" style={{ fontSize: 14, verticalAlign: 'middle' }}>
          {STATUS_LABELS[order.status] ?? order.status}
        </span>
      </h1>
      {order.status === 'pending_payment' && (
        <PendingPayment orderId={order.id} />
      )}
      {order.status === 'expired' && (
        <div className="alert alert-info">
          The payment window closed before payment arrived, so this order was
          released.
        </div>
      )}
      {order.status === 'awaiting_confirmation' && (
        <CodConfirm
          orderId={order.id}
          tq={tq}
          total={order.total}
          expiresAt={order.expiresAt}
        />
      )}
      {cod && (order.status === 'confirmed' || order.status === 'shipped') && (
        <div className="alert alert-ok">
          Thank you! Your order is confirmed. Please keep {money(order.total)}{' '}
          ready to pay the courier on delivery. Updates go to {order.email}.
        </div>
      )}
      {order.status === 'cancelled' && (
        <div className="alert alert-info">This order was cancelled.</div>
      )}
      {order.status === 'rto' && (
        <div className="alert alert-info">
          This parcel was returned to the store, so the order was closed.
        </div>
      )}
      {paidToday && !cod && order.status !== 'refunded' && (
        <div className="alert alert-ok">
          Thank you! Payment received on {date(order.paidAt)}. A confirmation
          was sent to {order.email}.
        </div>
      )}
      {demo && (
        <div className="demo-next">
          <p>
            <strong>Demo:</strong> order #{order.number} is also in this
            store&apos;s dashboard.
          </p>
          <a className="btn" href={await siteUrl(DASHBOARD_HOST, '/login')}>
            Now see it from the store owner&apos;s side →
          </a>
        </div>
      )}

      <div className="two-col">
        <div>
          {order.downloads.length > 0 && (
            <div className="panel" style={{ marginBottom: 20 }}>
              <h2>Your downloads</h2>
              {order.downloads.map((d) => {
                const left = d.maxDownloads - d.downloadsUsed;
                const expired = new Date(d.expiresAt) < new Date();
                return (
                  <div key={d.id} className="row" style={{ marginBottom: 10 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{d.filename}</div>
                      <div className="muted small">
                        {bytes(d.sizeBytes)} · {left} of {d.maxDownloads}{' '}
                        downloads left · until {date(d.expiresAt)}
                      </div>
                    </div>
                    {left > 0 && !expired && order.status !== 'refunded' ? (
                      <a
                        className="btn btn-small"
                        href={`/api/store/orders/${order.id}/downloads/${d.id}${tq}`}
                      >
                        Download
                      </a>
                    ) : (
                      <span className="muted small">Unavailable</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="panel">
            <h2>Items</h2>
            {order.items.map((i) => (
              <div key={i.id} className="row" style={{ marginBottom: 8 }}>
                <span style={{ flex: 1 }}>
                  {i.quantity} × {i.title}
                </span>
                <span className="price">{money(i.lineTotal)}</span>
              </div>
            ))}
            <table className="totals" style={{ marginTop: 10 }}>
              <tbody>
                <tr>
                  <td>Subtotal</td>
                  <td>{money(order.subtotal)}</td>
                </tr>
                {order.shippingTotal > 0 && (
                  <tr>
                    <td>Shipping</td>
                    <td>{money(order.shippingTotal)}</td>
                  </tr>
                )}
                {order.codFee > 0 && (
                  <tr>
                    <td>Cash on delivery fee</td>
                    <td>{money(order.codFee)}</td>
                  </tr>
                )}
                <tr className="muted small">
                  <td>Includes GST</td>
                  <td>{money(order.taxTotal)}</td>
                </tr>
                <tr className="grand">
                  <td>Total</td>
                  <td>{money(order.total)}</td>
                </tr>
                {order.refundedTotal > 0 && (
                  <tr>
                    <td>Refunded</td>
                    <td>−{money(order.refundedTotal)}</td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="muted small" style={{ marginTop: 8 }}>
              {cod
                ? paid
                  ? `Paid in cash on ${date(order.paidAt)}`
                  : 'Cash on delivery'
                : paid
                  ? `Paid online on ${date(order.paidAt)}`
                  : 'Paid online'}
            </div>
            {invoiceReady && (
              <a
                className="btn btn-secondary btn-small"
                style={{ marginTop: 14 }}
                href={`/api/store/orders/${order.id}/invoice${tq}`}
                target="_blank"
                rel="noreferrer"
              >
                View invoice
              </a>
            )}
          </div>
          {order.returns &&
            (order.returns.items.length > 0 ||
              order.returns.requests.length > 0) &&
            [
              'delivered',
              'shipped',
              'partially_refunded',
              'fulfilled',
              'paid',
            ].includes(order.status) && (
              <OrderReturns
                orderId={order.id}
                tq={tq}
                items={order.items}
                initial={order.returns}
              />
            )}
        </div>
        <div>
          {addr && (
            <div className="panel" style={{ marginBottom: 20 }}>
              <h2>Delivery</h2>
              <div>{addr.name}</div>
              <div>{addr.line1}</div>
              {addr.line2 && <div>{addr.line2}</div>}
              <div>
                {addr.city},{' '}
                {INDIAN_STATES[addr.stateCode ?? ''] ?? addr.stateCode}{' '}
                {addr.pincode}
              </div>
              <div className="muted small">{addr.phone}</div>
            </div>
          )}
          {order.shipments.length > 0 && (
            <div className="panel">
              <h2>Shipments</h2>
              {order.shipments.map((s) => (
                <div key={s.trackingNumber} style={{ marginBottom: 8 }}>
                  <div>
                    {s.carrier} ·{' '}
                    {s.trackingUrl ? (
                      <a href={s.trackingUrl}>{s.trackingNumber}</a>
                    ) : (
                      s.trackingNumber
                    )}
                  </div>
                  <div className="muted small">
                    {s.exchange ? 'Exchange shipped' : 'Shipped'}{' '}
                    {date(s.shippedAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
