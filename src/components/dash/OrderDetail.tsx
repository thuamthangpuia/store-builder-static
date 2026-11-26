'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import {
  date,
  dateTime,
  money,
  paiseToRupees,
  rupeesToPaise,
} from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import { RETURN_STATUS_LABELS } from '@/lib/policies';
import {
  Notice,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
} from './ui';

type Order = {
  id: string;
  number: number;
  status: string;
  needsAttention: boolean;
  attentionReason: string | null;
  email: string;
  customerName: string | null;
  phone: string | null;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  refundedTotal: number;
  /** Left to refund: the total less refunds that aren't failed, in flight included. */
  refundable: number;
  placeOfSupply: string;
  shippingAddress: Record<string, string> | null;
  createdAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  customerId: string | null;
  paymentMethod: 'prepaid' | 'cod';
  codFee: number;
  confirmedAt: string | null;
  deliveredAt: string | null;
  rtoAt: string | null;
  returns: {
    id: string;
    number: number;
    type: 'refund' | 'exchange';
    status: string;
    refundAmount: number | null;
    createdAt: string;
  }[];
  items: {
    id: string;
    title: string;
    sku: string | null;
    productType: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    gstRateBps: number;
    hsnCode: string | null;
  }[];
  payments: {
    id: string;
    provider: string;
    providerOrderId: string;
    providerPaymentId: string | null;
    status: string;
    amount: number;
    createdAt: string;
  }[];
  refunds: {
    id: string;
    amount: number;
    status: string;
    reason: string | null;
    method: 'gateway' | 'manual';
    reference: string | null;
    createdAt: string;
  }[];
  shipments: {
    id: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    shippedAt: string;
    returnRequestId: string | null;
  }[];
  downloads: {
    id: string;
    filename: string;
    downloadsUsed: number;
    maxDownloads: number;
    expiresAt: string;
  }[];
};

const SOLD = [
  'paid',
  'fulfilled',
  'shipped',
  'delivered',
  'partially_refunded',
];

export function OrderDetail({ id }: { id: string }) {
  const { data: o, error, reload } = useApi<Order>(`/admin/orders/${id}`);
  const action = useAction();
  const confirm = useConfirm();

  async function post(path: string, body: unknown, success: string) {
    const done = await action.run(
      () => api(`/admin/orders/${id}/${path}`, { body }),
      success
    );
    if (done) await reload();
  }

  if (error) return <Notice error={error} />;
  if (!o) return <PageSkeleton cards={3} />;

  const physical = o.items.some((i) => i.productType === 'physical');
  const cod = o.paymentMethod === 'cod';
  const refundable = o.refundable;
  const canRefund = SOLD.includes(o.status) && refundable > 0 && !!o.paidAt;
  const canShip = ['paid', 'confirmed', 'shipped'].includes(o.status);
  const cancellable = [
    'pending_payment',
    'expired',
    'awaiting_confirmation',
    'confirmed',
  ].includes(o.status);

  return (
    <>
      <PageHeader
        back={{ href: '/orders', label: 'Orders' }}
        title={`Order #${o.number}`}
        badges={
          <>
            <StatusBadge status={o.status} />
            <StatusBadge
              tone={cod ? 'warning' : 'neutral'}
              label={cod ? 'Cash on delivery' : 'Prepaid'}
            />
          </>
        }
      >
        {(o.paidAt || o.confirmedAt) && (
          <a
            className="btn btn-secondary"
            href={`/api/admin/orders/${o.id}/invoice`}
            target="_blank"
            rel="noreferrer"
          >
            Invoice
          </a>
        )}
      </PageHeader>
      {o.needsAttention && (
        <div className="alert alert-error row">
          <span style={{ flex: 1 }}>
            <strong>Needs attention:</strong>{' '}
            {o.attentionReason ?? 'Check this order.'}
          </span>
          <button
            className="btn btn-secondary btn-small"
            disabled={action.busy}
            onClick={() => post('resolve', {}, 'Marked as resolved.')}
          >
            Mark resolved
          </button>
        </div>
      )}

      <div className="detail-grid">
        <div>
          <div className="card card-flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">Price</th>
                  <th className="num">Qty</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.title}
                      <div className="muted small">
                        {[
                          i.sku,
                          `GST ${i.gstRateBps / 100}%`,
                          i.hsnCode ? `HSN ${i.hsnCode}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td className="num">{money(i.unitPrice)}</td>
                    <td className="num">{i.quantity}</td>
                    <td className="num">{money(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div
              style={{
                padding: '10px 14px 16px',
                marginLeft: 'auto',
                maxWidth: 320,
              }}
            >
              <table className="totals small">
                <tbody>
                  <tr>
                    <td>Subtotal</td>
                    <td>{money(o.subtotal)}</td>
                  </tr>
                  <tr>
                    <td>Shipping</td>
                    <td>{money(o.shippingTotal)}</td>
                  </tr>
                  {o.codFee > 0 && (
                    <tr>
                      <td>COD fee</td>
                      <td>{money(o.codFee)}</td>
                    </tr>
                  )}
                  {o.igst > 0 ? (
                    <tr className="muted">
                      <td>incl. IGST</td>
                      <td>{money(o.igst)}</td>
                    </tr>
                  ) : (
                    <tr className="muted">
                      <td>incl. CGST + SGST</td>
                      <td>
                        {money(o.cgst)} + {money(o.sgst)}
                      </td>
                    </tr>
                  )}
                  <tr className="grand">
                    <td>Total</td>
                    <td>{money(o.total)}</td>
                  </tr>
                  {o.refundedTotal > 0 && (
                    <tr>
                      <td>Refunded</td>
                      <td>−{money(o.refundedTotal)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {o.status === 'awaiting_confirmation' && (
            <div className="card row">
              <span style={{ flex: 1 }}>
                Cash on delivery: waiting for the shopper to confirm (we emailed
                them). If they don&apos;t, it&apos;s cancelled at{' '}
                {dateTime(o.expiresAt)}. Confirm it yourself after a call.
              </span>
              <button
                className="btn"
                disabled={action.busy}
                onClick={() =>
                  post('confirm', {}, 'Confirmed. You can ship it now.')
                }
              >
                Confirm order
              </button>
            </div>
          )}
          {physical && canShip && (
            <ShipForm
              busy={action.busy}
              onShip={(body) =>
                post(
                  'ship',
                  body,
                  'Marked as shipped. The customer was emailed.'
                )
              }
            />
          )}
          {o.status === 'shipped' && (
            <div className="card row">
              <span style={{ flex: 1 }}>
                {cod
                  ? `Has the courier delivered it and collected ${money(o.total)}?`
                  : 'Has the parcel arrived?'}
              </span>
              <button
                className="btn btn-secondary"
                disabled={action.busy}
                onClick={() =>
                  post(
                    'deliver',
                    {},
                    cod
                      ? 'Marked as delivered and paid.'
                      : 'Marked as delivered.'
                  )
                }
              >
                {cod ? 'Delivered, cash collected' : 'Mark delivered'}
              </button>
              {cod && (
                <button
                  className="btn btn-danger"
                  disabled={action.busy}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: 'Mark as returned to origin?',
                        body: 'Use this when the shopper refused the parcel. The items go back into stock.',
                        confirm: 'Mark as RTO',
                        danger: true,
                      })
                    )
                      post(
                        'rto',
                        { restock: true },
                        'Marked as returned to origin.'
                      );
                  }}
                >
                  Refused / RTO
                </button>
              )}
            </div>
          )}
          {canRefund && (
            <RefundForm
              max={refundable}
              cod={cod}
              physical={physical}
              busy={action.busy}
              onRefund={(body) => post('refunds', body, 'Refund issued.')}
            />
          )}
          {cancellable && (
            <div className="card row">
              <span style={{ flex: 1 }}>
                {o.status === 'pending_payment'
                  ? `Waiting for payment until ${dateTime(o.expiresAt)}. Cancelling releases the stock now.`
                  : o.status === 'expired'
                    ? 'Payment never arrived.'
                    : 'Nothing has been paid yet. Cancelling releases the stock and emails the shopper.'}
              </span>
              <button
                className="btn btn-danger"
                disabled={action.busy}
                onClick={async () => {
                  if (
                    !(await confirm({
                      title: `Cancel order #${o.number}?`,
                      body: 'The stock is released and the shopper is emailed. This can’t be undone.',
                      confirm: 'Cancel order',
                      cancel: 'Keep order',
                      danger: true,
                    }))
                  )
                    return;
                  post('cancel', {}, 'Order cancelled.');
                }}
              >
                Cancel order
              </button>
            </div>
          )}

          {o.returns.length > 0 && (
            <div className="card card-flush">
              <h2 style={{ padding: '14px 14px 0' }}>Returns and exchanges</h2>
              <table className="table">
                <tbody>
                  {o.returns.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/returns/${r.id}`}>R{r.number}</Link>
                      </td>
                      <td>{r.type === 'exchange' ? 'Exchange' : 'Refund'}</td>
                      <td>
                        <StatusBadge
                          status={r.status}
                          label={RETURN_STATUS_LABELS[r.status]}
                        />
                      </td>
                      <td className="num">
                        {r.refundAmount !== null ? money(r.refundAmount) : ''}
                      </td>
                      <td className="muted small">{date(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="card">
            <h2>Timeline</h2>
            <div className="small">
              <div>Placed {dateTime(o.createdAt)}</div>
              {o.confirmedAt && cod && (
                <div>COD order confirmed {dateTime(o.confirmedAt)}</div>
              )}
              {o.payments.map((p) => (
                <div key={p.id}>
                  Payment {p.status} · {money(p.amount)} · {p.provider}{' '}
                  {p.providerPaymentId ?? p.providerOrderId}
                </div>
              ))}
              {o.shipments.map((s) => (
                <div key={s.id}>
                  {s.returnRequestId ? 'Exchange shipped' : 'Shipped'}{' '}
                  {dateTime(s.shippedAt)} via {s.carrier} ·{' '}
                  {s.trackingUrl ? (
                    <a href={s.trackingUrl}>{s.trackingNumber}</a>
                  ) : (
                    s.trackingNumber
                  )}
                </div>
              ))}
              {o.deliveredAt && <div>Delivered {dateTime(o.deliveredAt)}</div>}
              {o.rtoAt && <div>Returned to origin {dateTime(o.rtoAt)}</div>}
              {o.refunds.map((r) => (
                <div key={r.id}>
                  Refund {r.status} {money(r.amount)} on {date(r.createdAt)}
                  {r.method === 'manual'
                    ? ` · paid directly${r.reference ? ` (${r.reference})` : ''}`
                    : ''}
                  {r.reason ? ` · ${r.reason}` : ''}
                  {r.status === 'requested' && r.method === 'gateway' && (
                    <>
                      {' '}
                      <button
                        type="button"
                        className="btn btn-small btn-secondary"
                        disabled={action.busy}
                        title="Razorpay's answer was lost. Retrying can't refund twice."
                        onClick={() =>
                          post(
                            'refunds',
                            { amount: r.amount, method: 'gateway' },
                            'Refund sent again.'
                          )
                        }
                      >
                        Retry
                      </button>
                    </>
                  )}
                </div>
              ))}
              {o.downloads.map((d) => (
                <div key={d.id}>
                  Download {d.filename}: {d.downloadsUsed}/{d.maxDownloads}{' '}
                  used, until {date(d.expiresAt)}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <h2>Customer</h2>
            <div>{o.customerName ?? '—'}</div>
            <div className="small">
              <a href={`mailto:${o.email}`}>{o.email}</a>
            </div>
            {o.phone && <div className="small">{o.phone}</div>}
          </div>
          {o.shippingAddress && (
            <div className="card">
              <h2>Ship to</h2>
              <div className="small">
                <div>{o.shippingAddress.name}</div>
                <div>{o.shippingAddress.line1}</div>
                {o.shippingAddress.line2 && (
                  <div>{o.shippingAddress.line2}</div>
                )}
                <div>
                  {o.shippingAddress.city},{' '}
                  {INDIAN_STATES[o.shippingAddress.stateCode ?? ''] ?? ''}{' '}
                  {o.shippingAddress.pincode}
                </div>
                <div>{o.shippingAddress.phone}</div>
              </div>
            </div>
          )}
          <div className="card">
            <h2>Tax</h2>
            <div className="small">
              Place of supply:{' '}
              {INDIAN_STATES[o.placeOfSupply] ?? o.placeOfSupply}
            </div>
            <div className="small">GST included: {money(o.taxTotal)}</div>
          </div>
        </div>
      </div>
    </>
  );
}

function ShipForm({
  busy,
  onShip,
}: {
  busy: boolean;
  onShip: (body: unknown) => void;
}) {
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTracking] = useState('');
  const [trackingUrl, setUrl] = useState('');
  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        onShip({ carrier, trackingNumber, trackingUrl });
      }}
    >
      <h2>Ship this order</h2>
      <div className="grid-3">
        <label className="field">
          <span>Courier</span>
          <input
            className="input"
            required
            list="carriers"
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
          />
          <datalist id="carriers">
            {[
              'Delhivery',
              'Blue Dart',
              'DTDC',
              'India Post',
              'Ekart',
              'Xpressbees',
              'Shiprocket',
            ].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Tracking number</span>
          <input
            className="input"
            required
            value={trackingNumber}
            onChange={(e) => setTracking(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Tracking link (optional)</span>
          <input
            className="input"
            type="url"
            value={trackingUrl}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
      </div>
      <button className="btn" disabled={busy}>
        Mark as shipped
      </button>
    </form>
  );
}

function RefundForm({
  max,
  cod,
  physical,
  busy,
  onRefund,
}: {
  max: number;
  cod: boolean;
  physical: boolean;
  busy: boolean;
  onRefund: (body: unknown) => void;
}) {
  const [amount, setAmount] = useState(paiseToRupees(max));
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(false);
  const [reference, setReference] = useState('');
  const confirm = useConfirm();
  return (
    <form
      className="card"
      onSubmit={async (e) => {
        e.preventDefault();
        const paise = rupeesToPaise(amount);
        if (
          !(await confirm(
            cod
              ? {
                  title: `Record a refund of ${money(paise)}?`,
                  body: 'For money you paid the customer directly.',
                  confirm: 'Record refund',
                }
              : {
                  title: `Refund ${money(paise)}?`,
                  body: 'The money goes back to the customer through Razorpay. This can’t be undone.',
                  confirm: `Refund ${money(paise)}`,
                  danger: true,
                }
          ))
        )
          return;
        onRefund({
          amount: paise,
          reason: reason || undefined,
          restock,
          method: cod ? 'manual' : 'gateway',
          reference: cod && reference ? reference : undefined,
        });
      }}
    >
      <h2>Refund</h2>
      {cod && (
        <p className="muted small" style={{ marginTop: -8 }}>
          This was paid in cash, so refund the customer yourself (UPI or bank
          transfer) and record it here. They get an email.
        </p>
      )}
      <div className="grid-2">
        <label className="field">
          <span>Amount ₹</span>
          <input
            className="input"
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <small>Up to {money(max)}</small>
        </label>
        <label className="field">
          <span>Reason (optional)</span>
          <input
            className="input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {cod && (
          <label className="field">
            <span>UPI / bank reference (optional)</span>
            <input
              className="input"
              maxLength={120}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
        )}
      </div>
      {physical && (
        <label className="row small" style={{ marginBottom: 12 }}>
          <input
            type="checkbox"
            checked={restock}
            onChange={(e) => setRestock(e.target.checked)}
          />
          Put the items back in stock
        </label>
      )}
      <button className="btn btn-danger" disabled={busy}>
        {cod ? 'Record refund' : 'Issue refund'}
      </button>
    </form>
  );
}
