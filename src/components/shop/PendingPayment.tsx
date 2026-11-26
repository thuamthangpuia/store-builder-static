'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { recallPayment, type CheckoutResult } from '@/lib/payment';
import { PaymentPanel } from './PaymentPanel';

/**
 * An unpaid order: reopen payment if this tab started it, and refresh now and
 * then in case the payment lands by webhook.
 */
export function PendingPayment({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [result, setResult] = useState<CheckoutResult | null>(null);

  useEffect(() => {
    setResult(recallPayment(orderId));
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [orderId, router]);

  if (!result || new Date(result.order.expiresAt) < new Date()) {
    return (
      <div className="alert alert-info">
        Waiting for payment confirmation. This page updates by itself.
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 460, marginBottom: 24 }}>
      <PaymentPanel result={result} onPaid={() => router.refresh()} />
    </div>
  );
}
