'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useApi } from '@/components/dash/ui';
import { date, money, STATUS_LABELS } from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import type { ShopperOrder } from '@/lib/types';
import { PendingPayment } from '@/components/shop/PendingPayment';
import { CodConfirm } from '@/components/shop/OrderActions';

/** The shopper's order page (the confirmation after checkout). */
export function OrderView() {
  const id = useSearchParams().get('id') ?? '';
  const {
    data: order,
    error,
    reload,
  } = useApi<ShopperOrder>(`/store/orders/${encodeURIComponent(id)}`);

  if (!order && !error) return <div style={{ minHeight: '100vh' }} />;
  if (!order) {
    return (
      <div className="wrap closed">
        <div>
          <h1>Order not found</h1>
          <p className="muted">
            Orders live in this browser only, and Reset demo clears them.
          </p>
          <Link href="/store" className="btn">
            Back to the shop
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
  const addr = order.shippingAddress;

  return (
    <div className="wrap">
      <h1 className="page-title">
        Order #{order.number}{' '}
        <span className="tag" style={{ fontSize: 14, verticalAlign: 'middle' }}>
          {STATUS_LABELS[order.status] ?? order.status}
        </span>
      </h1>
      {order.status === 'pending_payment' && (
        <PendingPayment orderId={order.id} onPaid={reload} />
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
          total={order.total}
          expiresAt={order.expiresAt}
          onConfirmed={reload}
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
          Thank you! Payment received on {date(order.paidAt)}. (The full app
          emails a confirmation to {order.email}.)
        </div>
      )}
      <div className="demo-next">
        <p>
          <strong>Demo:</strong> order #{order.number} is also in this
          store&apos;s dashboard.
        </p>
        <Link className="btn" href="/dashboard/login">
          Now see it from the store owner&apos;s side →
        </Link>
      </div>

      <div className="two-col">
        <div>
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
          </div>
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
