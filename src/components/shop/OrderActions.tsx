'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';
import { date, money } from '@/lib/format';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '@/lib/policies';
import type { ShopperOrder, ShopperReturns } from '@/lib/types';

/** "Yes, I'll pay cash on delivery": stops the order being auto-cancelled. */
export function CodConfirm({
  orderId,
  tq,
  total,
  expiresAt,
}: {
  orderId: string;
  tq: string;
  total: number;
  expiresAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api(`/store/orders/${orderId}/confirm${tq}`, { body: {} });
      router.refresh();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="alert alert-info">
      <p style={{ marginTop: 0 }}>
        <strong>Please confirm your cash on delivery order.</strong> You&apos;ll
        pay {money(total)} to the courier when it arrives. We ship once you
        confirm
        {expiresAt
          ? `; unconfirmed orders are cancelled on ${date(expiresAt)}`
          : ''}
        .
      </p>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <button className="btn" disabled={busy} onClick={confirm}>
        {busy ? 'Confirming…' : 'Confirm my order'}
      </button>
    </div>
  );
}

type Line = { qty: number; replacement: string };

/** Return windows per item, past requests, and the form to ask for a return. */
export function OrderReturns({
  orderId,
  tq,
  items,
  initial,
}: {
  orderId: string;
  tq: string;
  items: ShopperOrder['items'];
  initial: ShopperReturns;
}) {
  const [returns, setReturns] = useState(initial);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'exchange' | 'refund'>('exchange');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Record<string, Line>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  // Per-field messages (items, each swap choice, reason) after submit or blur.
  const [invalid, setInvalid] = useState<{
    items?: string;
    swaps?: string[];
    reason?: string;
  }>({});

  const state = (id: string) => returns.items.find((s) => s.orderItemId === id);
  const anyRefund = returns.items.some((s) => s.canRefund);
  const anyExchange = returns.items.some(
    (s) => s.canExchange && s.exchangeChoices.length > 0
  );
  const canAsk = anyRefund || anyExchange;
  const effectiveType =
    type === 'exchange' && !anyExchange
      ? 'refund'
      : type === 'refund' && !anyRefund
        ? 'exchange'
        : type;

  const eligible = items.filter((i) => {
    const s = state(i.id);
    return (
      s &&
      s.returnableQuantity > 0 &&
      (effectiveType === 'refund'
        ? s.canRefund
        : s.canExchange && s.exchangeChoices.length > 0)
    );
  });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = eligible
      .map((i) => ({ item: i, line: lines[i.id] }))
      .filter((x) => x.line && x.line.qty > 0);
    const found = {
      items: chosen.length === 0 ? 'Choose at least one item.' : undefined,
      swaps:
        effectiveType === 'exchange'
          ? chosen.filter((x) => !x.line!.replacement).map((x) => x.item.id)
          : [],
      reason: reason ? undefined : 'Choose a reason.',
    };
    setInvalid(found);
    const first = found.items
      ? 'ret-item-0'
      : found.swaps.length > 0
        ? `ret-swap-${found.swaps[0]}`
        : found.reason
          ? 'ret-reason'
          : null;
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const view = await api<ShopperOrder>(
        `/store/orders/${orderId}/returns${tq}`,
        {
          body: {
            type: effectiveType,
            reason,
            note: note || undefined,
            items: chosen.map(({ item, line }) => ({
              orderItemId: item.id,
              quantity: line!.qty,
              replacementVariantId:
                effectiveType === 'exchange' ? line!.replacement : undefined,
            })),
          },
        }
      );
      if (view.returns) setReturns(view.returns);
      setOpen(false);
      setLines({});
      setNote('');
      setOk(
        "Request sent. We'll email you once the store reviews it, with where to send the item."
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(requestId: string) {
    if (!window.confirm('Withdraw this request?')) return;
    try {
      const view = await api<ShopperOrder>(
        `/store/orders/${orderId}/returns/${requestId}/cancel${tq}`,
        { body: {} }
      );
      if (view.returns) setReturns(view.returns);
    } catch (err) {
      setError(errorText(err));
    }
  }

  const windows = items
    .map((i) => ({ item: i, s: state(i.id) }))
    .filter((x) => x.s);

  return (
    <div className="panel" style={{ marginTop: 20 }}>
      <h2>Returns and exchanges</h2>
      {ok && (
        <div className="alert alert-ok" role="status">
          {ok}
        </div>
      )}
      {windows.map(({ item, s }) => (
        <div key={item.id} className="small" style={{ marginBottom: 6 }}>
          <strong>{item.title}:</strong> {s!.policySummary}
          {s!.exchangeUntil && s!.canExchange && (
            <> · exchange by {date(s!.exchangeUntil)}</>
          )}
          {s!.refundUntil && s!.canRefund && (
            <> · refund by {date(s!.refundUntil)}</>
          )}
          {s!.conditions && <div className="muted">{s!.conditions}</div>}
        </div>
      ))}

      {returns.requests.map((r) => (
        <div key={r.id} className="return-request">
          <div className="row">
            <strong style={{ flex: 1 }}>
              {r.type === 'exchange' ? 'Exchange' : 'Return'} R{r.number}
            </strong>
            <span className="tag">
              {RETURN_STATUS_LABELS[r.status] ?? r.status}
            </span>
          </div>
          <div className="small">
            {r.items
              .map(
                (i) =>
                  `${i.quantity} × ${i.title}${i.replacementTitle ? ` → ${i.replacementTitle}` : ''}`
              )
              .join(', ')}
          </div>
          <div className="muted small">
            {RETURN_REASON_LABELS[r.reason] ?? r.reason} · {date(r.createdAt)}
            {r.refundAmount !== null && ` · refunded ${money(r.refundAmount)}`}
          </div>
          {r.staffNote && <div className="small">Store: {r.staffNote}</div>}
          {r.status === 'requested' && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              style={{ marginTop: 6 }}
              onClick={() => withdraw(r.id)}
            >
              Withdraw
            </button>
          )}
        </div>
      ))}

      {canAsk && !open && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: 8 }}
          onClick={() => {
            setOpen(true);
            setOk(null);
          }}
        >
          Return or exchange an item
        </button>
      )}

      {open && (
        <form onSubmit={submit} style={{ marginTop: 12 }} noValidate>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <div className="row" style={{ marginBottom: 10 }}>
            {anyExchange && (
              <label className="row small">
                <input
                  type="radio"
                  name="return-type"
                  checked={effectiveType === 'exchange'}
                  onChange={() => setType('exchange')}
                />
                Exchange (e.g. another size)
              </label>
            )}
            {anyRefund && (
              <label className="row small">
                <input
                  type="radio"
                  name="return-type"
                  checked={effectiveType === 'refund'}
                  onChange={() => setType('refund')}
                />
                Refund
              </label>
            )}
          </div>
          <fieldset
            className="return-items"
            aria-describedby={invalid.items ? 'ret-items-err' : undefined}
          >
            <legend className="small">
              <strong>Items</strong>
            </legend>
            {eligible.map((i, n) => {
              const s = state(i.id)!;
              const swapMissing = invalid.swaps?.includes(i.id);
              const line = lines[i.id] ?? { qty: 0, replacement: '' };
              const setLine = (patch: Partial<Line>) =>
                setLines({ ...lines, [i.id]: { ...line, ...patch } });
              return (
                <div key={i.id} className="return-line">
                  <label className="row small" style={{ flex: 1 }}>
                    <input
                      id={`ret-item-${n}`}
                      type="checkbox"
                      checked={line.qty > 0}
                      onChange={(e) => {
                        setLine({ qty: e.target.checked ? 1 : 0 });
                        if (e.target.checked)
                          setInvalid((v) => ({ ...v, items: undefined }));
                      }}
                    />
                    {i.title}
                  </label>
                  {line.qty > 0 && s.returnableQuantity > 1 && (
                    <select
                      className="select"
                      aria-label={`Quantity of ${i.title}`}
                      value={line.qty}
                      onChange={(e) => setLine({ qty: Number(e.target.value) })}
                    >
                      {Array.from(
                        { length: s.returnableQuantity },
                        (_, n) => n + 1
                      ).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  )}
                  {line.qty > 0 && effectiveType === 'exchange' && (
                    <select
                      id={`ret-swap-${i.id}`}
                      className="select"
                      aria-label={`Swap ${i.title} for`}
                      required
                      aria-invalid={swapMissing || undefined}
                      aria-describedby={
                        swapMissing ? `ret-swap-${i.id}-err` : undefined
                      }
                      value={line.replacement}
                      onChange={(e) => {
                        setLine({ replacement: e.target.value });
                        setInvalid((v) => ({
                          ...v,
                          swaps: v.swaps?.filter((id) => id !== i.id),
                        }));
                      }}
                    >
                      <option value="">Swap for…</option>
                      {s.exchangeChoices.map((c) => (
                        <option key={c.variantId} value={c.variantId}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  )}
                  {swapMissing && line.qty > 0 && (
                    <span id={`ret-swap-${i.id}-err`} className="field-error">
                      Choose what to swap it for.
                    </span>
                  )}
                </div>
              );
            })}
            {invalid.items && (
              <span id="ret-items-err" className="field-error">
                {invalid.items}
              </span>
            )}
          </fieldset>
          <label className="field">
            <span>Reason</span>
            <select
              id="ret-reason"
              className="select"
              required
              aria-invalid={invalid.reason ? true : undefined}
              aria-describedby={invalid.reason ? 'ret-reason-err' : undefined}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setInvalid((v) => ({ ...v, reason: undefined }));
              }}
              onBlur={(e) =>
                setInvalid((v) => ({
                  ...v,
                  reason: e.target.value ? undefined : 'Choose a reason.',
                }))
              }
            >
              <option value="" disabled>
                Choose a reason
              </option>
              {Object.entries(RETURN_REASON_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            {invalid.reason && (
              <span id="ret-reason-err" className="field-error">
                {invalid.reason}
              </span>
            )}
          </label>
          <label className="field">
            <span>Anything else? (optional)</span>
            <textarea
              className="textarea"
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="row">
            <button className="btn" disabled={busy}>
              {busy ? 'Sending…' : 'Send request'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
          <p className="muted small">
            Exchanges are for the same product at the same price, subject to
            stock.
          </p>
        </form>
      )}
    </div>
  );
}
