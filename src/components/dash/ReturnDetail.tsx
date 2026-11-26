'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { dateTime, money, paiseToRupees, rupeesToPaise } from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '@/lib/policies';
import {
  Notice,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
} from './ui';

type Detail = {
  id: string;
  number: number;
  type: 'refund' | 'exchange';
  status: string;
  reason: string;
  customerNote: string | null;
  staffNote: string | null;
  refundAmount: number | null;
  createdAt: string;
  approvedAt: string | null;
  receivedAt: string | null;
  resolvedAt: string | null;
  order: {
    id: string;
    number: number;
    status: string;
    customerName: string | null;
    email: string;
    phone: string | null;
    paymentMethod: 'prepaid' | 'cod';
    total: number;
    refundedTotal: number;
    refundable: number;
    deliveredAt: string | null;
  };
  items: {
    id: string;
    orderItemId: string;
    quantity: number;
    title: string;
    sku: string | null;
    unitPrice: number;
    policySummary: string;
    replacementTitle: string | null;
    replacementReserved: boolean;
    resaleable: boolean | null;
  }[];
  suggestedRefund: number | null;
  returnAddress: {
    line1: string;
    line2?: string;
    city: string;
    stateCode: string;
    pincode: string;
  } | null;
};

const CARRIERS = [
  'Delhivery',
  'Blue Dart',
  'DTDC',
  'India Post',
  'Ekart',
  'Xpressbees',
  'Shiprocket',
];

export function ReturnDetail({ id }: { id: string }) {
  const { data: r, error, setData } = useApi<Detail>(`/admin/returns/${id}`);
  const action = useAction();

  async function post(path: string, body: unknown, success: string) {
    await action.run(async () => {
      setData(await api<Detail>(`/admin/returns/${id}/${path}`, { body }));
    }, success);
  }

  if (error) return <Notice error={error} />;
  if (!r) return <PageSkeleton cards={3} />;

  const exchange = r.type === 'exchange';
  const open = ['requested', 'approved', 'received'].includes(r.status);

  return (
    <>
      <PageHeader
        back={{ href: '/returns', label: 'Returns' }}
        title={`Return R${r.number}`}
        badges={
          <>
            <StatusBadge
              status={r.status}
              label={RETURN_STATUS_LABELS[r.status]}
            />
            <StatusBadge label={exchange ? 'Exchange' : 'Refund'} />
          </>
        }
      />

      <div className="detail-grid">
        <div>
          <div className="card card-flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">Qty</th>
                  <th>{exchange ? 'Swap for' : 'Value'}</th>
                </tr>
              </thead>
              <tbody>
                {r.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.title}
                      <div className="muted small">
                        {[i.sku, i.policySummary].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="num">{i.quantity}</td>
                    <td>
                      {exchange ? (
                        <>
                          {i.replacementTitle ?? '—'}
                          {i.replacementReserved && (
                            <div className="muted small">Stock held</div>
                          )}
                        </>
                      ) : (
                        money(i.unitPrice * i.quantity)
                      )}
                      {i.resaleable === false && (
                        <div className="muted small">Not resaleable</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="small" style={{ padding: '10px 14px 14px' }}>
              <div>
                <strong>Reason:</strong>{' '}
                {RETURN_REASON_LABELS[r.reason] ?? r.reason}
              </div>
              {r.customerNote && (
                <div>
                  <strong>Shopper says:</strong> {r.customerNote}
                </div>
              )}
              {r.staffNote && (
                <div>
                  <strong>Your note:</strong> {r.staffNote}
                </div>
              )}
            </div>
          </div>

          {r.status === 'requested' && (
            <ReviewCard
              exchange={exchange}
              busy={action.busy}
              onApprove={(note) =>
                post(
                  'approve',
                  { note: note || undefined },
                  exchange
                    ? 'Approved. The replacement is held and the shopper was emailed your return address.'
                    : 'Approved. The shopper was emailed your return address.'
                )
              }
              onReject={(note) =>
                post('reject', { note }, 'Rejected. The shopper was emailed.')
              }
            />
          )}

          {r.status === 'approved' && (
            <ReceiveCard
              items={r.items}
              busy={action.busy}
              onReceive={(items) =>
                post(
                  'receive',
                  { items },
                  'Marked as received. Resaleable items are back in stock.'
                )
              }
            />
          )}

          {(r.status === 'approved' || r.status === 'received') &&
            (exchange ? (
              <ExchangeShipCard
                busy={action.busy}
                received={r.status === 'received'}
                onShip={(shipment) =>
                  post(
                    'complete',
                    { shipment },
                    'Replacement shipped. The shopper was emailed the tracking.'
                  )
                }
              />
            ) : (
              <RefundCard
                suggested={r.suggestedRefund ?? 0}
                max={r.order.refundable}
                cod={r.order.paymentMethod === 'cod'}
                received={r.status === 'received'}
                busy={action.busy}
                onRefund={(refund) =>
                  post('complete', { refund }, 'Refunded and completed.')
                }
              />
            ))}

          {!open && r.refundAmount !== null && (
            <div className="card small">Refunded {money(r.refundAmount)}.</div>
          )}

          <div className="card">
            <h2>Timeline</h2>
            <div className="small">
              <div>Requested {dateTime(r.createdAt)}</div>
              {r.approvedAt && <div>Approved {dateTime(r.approvedAt)}</div>}
              {r.receivedAt && <div>Received {dateTime(r.receivedAt)}</div>}
              {r.resolvedAt && (
                <div>
                  {RETURN_STATUS_LABELS[r.status]} {dateTime(r.resolvedAt)}
                </div>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <h2>Order</h2>
            <div>
              <Link href={`/orders/${r.order.id}`}>#{r.order.number}</Link>{' '}
              <StatusBadge status={r.order.status} />
            </div>
            <div className="small" style={{ marginTop: 6 }}>
              {money(r.order.total)}
              {r.order.paymentMethod === 'cod' ? ' · cash on delivery' : ''}
            </div>
            {r.order.deliveredAt && (
              <div className="small muted">
                Delivered {dateTime(r.order.deliveredAt)}
              </div>
            )}
          </div>
          <div className="card">
            <h2>Customer</h2>
            <div>{r.order.customerName ?? '—'}</div>
            <div className="small">
              <a href={`mailto:${r.order.email}`}>{r.order.email}</a>
            </div>
            {r.order.phone && <div className="small">{r.order.phone}</div>}
          </div>
          {r.returnAddress && (
            <div className="card">
              <h2>Return address</h2>
              <div className="small">
                <div>{r.returnAddress.line1}</div>
                {r.returnAddress.line2 && <div>{r.returnAddress.line2}</div>}
                <div>
                  {r.returnAddress.city},{' '}
                  {INDIAN_STATES[r.returnAddress.stateCode] ?? ''}{' '}
                  {r.returnAddress.pincode}
                </div>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>
                Sent to the shopper when you approve. Change it in Settings.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ReviewCard({
  exchange,
  busy,
  onApprove,
  onReject,
}: {
  exchange: boolean;
  busy: boolean;
  onApprove: (note: string) => void;
  onReject: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  const confirm = useConfirm();
  return (
    <div className="card">
      <h2>Review</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        {exchange
          ? 'Approving holds the replacement in stock and asks the shopper to send the item back.'
          : 'Approving asks the shopper to send the item back. You refund once it arrives, or straight away.'}
      </p>
      <label className="field">
        <span>Note to the shopper (needed to reject)</span>
        <textarea
          className="textarea"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => onApprove(note)}>
          Approve
        </button>
        <button
          className="btn btn-danger"
          disabled={busy || !note.trim()}
          onClick={async () => {
            if (
              await confirm({
                title: 'Reject this request?',
                body: 'The shopper is emailed your note.',
                confirm: 'Reject request',
                danger: true,
              })
            )
              onReject(note);
          }}
        >
          Reject
        </button>
      </div>
    </div>
  );
}

function ReceiveCard({
  items,
  busy,
  onReceive,
}: {
  items: Detail['items'];
  busy: boolean;
  onReceive: (items: { id: string; resaleable: boolean }[]) => void;
}) {
  const [resaleable, setResaleable] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((i) => [i.id, true]))
  );
  return (
    <div className="card">
      <h2>Parcel back?</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        Ticked items go back into stock.
      </p>
      {items.map((i) => (
        <label key={i.id} className="row small" style={{ marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={resaleable[i.id] ?? true}
            onChange={(e) =>
              setResaleable({ ...resaleable, [i.id]: e.target.checked })
            }
          />
          {i.title} × {i.quantity} can be sold again
        </label>
      ))}
      <button
        className="btn btn-secondary"
        disabled={busy}
        onClick={() =>
          onReceive(
            items.map((i) => ({
              id: i.id,
              resaleable: resaleable[i.id] ?? true,
            }))
          )
        }
      >
        Mark received
      </button>
    </div>
  );
}

function RefundCard({
  suggested,
  max,
  cod,
  received,
  busy,
  onRefund,
}: {
  suggested: number;
  max: number;
  cod: boolean;
  received: boolean;
  busy: boolean;
  onRefund: (refund: {
    amount: number;
    method: 'gateway' | 'manual';
    reference?: string;
  }) => void;
}) {
  const [amount, setAmount] = useState(paiseToRupees(suggested));
  const [reference, setReference] = useState('');
  const confirm = useConfirm();
  useEffect(() => setAmount(paiseToRupees(suggested)), [suggested]);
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
                  body: 'For money you paid the shopper directly. This closes the request.',
                  confirm: 'Record refund',
                }
              : {
                  title: `Refund ${money(paise)}?`,
                  body: 'The money goes back through Razorpay and the request is closed. This can’t be undone.',
                  confirm: `Refund ${money(paise)}`,
                  danger: true,
                }
          ))
        )
          return;
        onRefund({
          amount: paise,
          method: cod ? 'manual' : 'gateway',
          reference: cod && reference ? reference : undefined,
        });
      }}
    >
      <h2>Refund</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        {received
          ? 'The items are back.'
          : "You haven't marked the items received. You can still refund now, e.g. for a damaged item you don't need back."}{' '}
        {cod
          ? 'This order was paid in cash: pay the shopper by UPI or bank transfer, then record it here.'
          : ''}
      </p>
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
          <small>
            Suggested {money(suggested)} (after any return fee), up to{' '}
            {money(max)}
          </small>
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
      <button className="btn btn-danger" disabled={busy}>
        {cod ? 'Record refund and complete' : 'Refund and complete'}
      </button>
    </form>
  );
}

function ExchangeShipCard({
  busy,
  received,
  onShip,
}: {
  busy: boolean;
  received: boolean;
  onShip: (shipment: {
    carrier: string;
    trackingNumber: string;
    trackingUrl: string;
  }) => void;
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
      <h2>Ship the replacement</h2>
      {!received && (
        <p className="muted small" style={{ marginTop: -8 }}>
          You haven&apos;t marked the original received yet. Most stores wait
          for it, but you can ship now.
        </p>
      )}
      <div className="grid-3">
        <label className="field">
          <span>Courier</span>
          <input
            className="input"
            required
            list="return-carriers"
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
          />
          <datalist id="return-carriers">
            {CARRIERS.map((c) => (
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
        Mark replacement shipped
      </button>
    </form>
  );
}
