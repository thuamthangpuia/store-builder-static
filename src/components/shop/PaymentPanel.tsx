'use client';

import { useState } from 'react';
import { errorText } from '@/lib/api';
import { money } from '@/lib/format';
import {
  forgetPayment,
  payWithRazorpay,
  simulatePayment,
  type CheckoutResult,
} from '@/lib/payment';

/**
 * Takes the shopper through payment for a pending order: Razorpay Checkout for
 * real stores, or a "simulate" button for stores on the local mock provider.
 */
export function PaymentPanel({
  result,
  onPaid,
  onDismiss,
}: {
  result: CheckoutResult;
  onPaid: () => void;
  onDismiss?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMock = result.payment.provider === 'mock';

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      if (isMock) {
        await simulatePayment(result);
      } else if ((await payWithRazorpay(result)) === 'dismissed') {
        setBusy(false);
        onDismiss?.();
        return;
      }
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
      {isMock && (
        <div className="alert alert-info">
          This store uses the test payment provider. No money moves; the button
          below marks the order as paid.
        </div>
      )}
      {!isMock && result.payment.testMode && (
        <div className="alert alert-info">
          This store is in Razorpay test mode. No real money moves.
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}
      <button
        className="btn btn-block"
        style={{ padding: 12 }}
        onClick={pay}
        disabled={busy}
      >
        {busy
          ? 'Processing…'
          : isMock
            ? 'Simulate successful payment'
            : 'Pay with Razorpay'}
      </button>
      {!isMock && (
        <p className="muted small">
          UPI, cards, netbanking and wallets via Razorpay.
        </p>
      )}
    </div>
  );
}
