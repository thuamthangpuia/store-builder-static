'use client';

import { useState } from 'react';
import { errorText } from '@/lib/api';
import { money } from '@/lib/format';
import {
  forgetPayment,
  simulatePayment,
  type CheckoutResult,
} from '@/lib/payment';

/**
 * Takes the shopper through payment for a pending order. The full app opens
 * Razorpay Checkout; this demo has only the test provider's "simulate" button.
 */
export function PaymentPanel({
  result,
  onPaid,
}: {
  result: CheckoutResult;
  onPaid: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      await simulatePayment(result);
      forgetPayment(result.order.id);
      onPaid();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <h2>Pay {money(result.order.total)}</h2>
      <p className="muted small">
        Order #{result.order.number}. Items are held for you until{' '}
        {new Date(result.order.expiresAt).toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        })}
        .
      </p>
      <div className="alert alert-info">
        This store uses the test payment provider. No money moves; the button
        below marks the order as paid.
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <button
        className="btn btn-block"
        style={{ padding: 12 }}
        onClick={pay}
        disabled={busy}
      >
        {busy ? 'Processing…' : 'Simulate successful payment'}
      </button>
    </div>
  );
}
