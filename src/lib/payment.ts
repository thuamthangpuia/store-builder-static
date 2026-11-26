'use client';

import { api } from './api';

export type CheckoutResult = {
  order: {
    id: string;
    number: number;
    total: number;
    currency: string;
    expiresAt: string;
  };
  accessToken: string;
  payment: {
    provider: 'razorpay' | 'mock';
    keyId: string;
    testMode?: boolean;
    providerOrderId: string;
    amount: number;
    currency: string;
    storeName: string;
    prefill: { name?: string; email?: string; contact?: string };
  };
};

/** What POST /store/checkout returns: a payment to open, or a COD order. */
export type CheckoutResponse =
  | (CheckoutResult & { paymentMethod: 'prepaid' })
  | {
      order: CheckoutResult['order'] & { status: string };
      accessToken: string;
      paymentMethod: 'cod';
      payment: null;
    };

const key = (orderId: string) => `pending-payment:${orderId}`;

/** Keep the payment details for this tab so the order page can reopen payment. */
export function rememberPayment(result: CheckoutResult) {
  try {
    sessionStorage.setItem(key(result.order.id), JSON.stringify(result));
  } catch {
    // Storage can be blocked; the order page then just shows the status.
  }
}

export function recallPayment(orderId: string): CheckoutResult | null {
  try {
    const raw = sessionStorage.getItem(key(orderId));
    return raw ? (JSON.parse(raw) as CheckoutResult) : null;
  } catch {
    return null;
  }
}

export function forgetPayment(orderId: string) {
  try {
    sessionStorage.removeItem(key(orderId));
  } catch {
    // ignore
  }
}

/** The demo's test payment provider "pays" when asked. */
export async function simulatePayment(result: CheckoutResult): Promise<void> {
  await api(`/store/checkout/${result.order.id}/simulate-payment`, {
    body: { t: result.accessToken },
  });
}

export function orderPath(result: { order: { id: string } }) {
  return `/store/order/?id=${encodeURIComponent(result.order.id)}`;
}
