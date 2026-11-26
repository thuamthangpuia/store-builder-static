'use client';

import { useEffect, useState } from 'react';
import { recallPayment, type CheckoutResult } from '@/lib/payment';
import { PaymentPanel } from './PaymentPanel';

/** An unpaid order: reopen payment if this tab started it. */
export function PendingPayment({
  orderId,
  onPaid,
}: {
  orderId: string;
  onPaid: () => void;
}) {
  const [result, setResult] = useState<CheckoutResult | null>(null);

  useEffect(() => setResult(recallPayment(orderId)), [orderId]);

  if (!result || new Date(result.order.expiresAt) < new Date()) {
    return (
      <div className="alert alert-info">
        Waiting for payment. It was started in another tab; this demo can only
        take it there.
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 460, marginBottom: 24 }}>
      <PaymentPanel result={result} onPaid={onPaid} />
    </div>
  );
}
