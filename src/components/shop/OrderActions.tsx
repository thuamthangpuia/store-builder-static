'use client';

import { useState } from 'react';
import { api, errorText } from '@/lib/api';
import { date, money } from '@/lib/format';

/** "Yes, I'll pay cash on delivery": stops the order being auto-cancelled. */
export function CodConfirm({
  orderId,
  total,
  expiresAt,
  onConfirmed,
}: {
  orderId: string;
  total: number;
  expiresAt: string | null;
  onConfirmed: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api(`/store/orders/${orderId}/confirm`, { body: {} });
      onConfirmed();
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
