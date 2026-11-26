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

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCtor = new (options: Record<string, unknown>) => { open(): void };

function loadRazorpay(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () =>
      w.Razorpay
        ? resolve(w.Razorpay)
        : reject(new Error('Razorpay did not load'));
    s.onerror = () =>
      reject(new Error('Could not load Razorpay. Check your connection.'));
    document.body.appendChild(s);
  });
}

/**
 * Open Razorpay Checkout; resolves 'paid' once our API has checked the
 * signature. The API may answer "pending" (Razorpay not confirmed yet); the
 * order page then waits for the webhook.
 */
export async function payWithRazorpay(
  result: CheckoutResult
): Promise<'paid' | 'dismissed'> {
  const Razorpay = await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: result.payment.keyId,
      amount: result.payment.amount,
      currency: result.payment.currency,
      name: result.payment.storeName,
      description: `Order #${result.order.number}`,
      order_id: result.payment.providerOrderId,
      prefill: result.payment.prefill,
      handler: (resp: RazorpayResponse) => {
        api('/store/checkout/verify', {
          body: {
            orderId: result.order.id,
            providerOrderId: resp.razorpay_order_id,
            providerPaymentId: resp.razorpay_payment_id,
            signature: resp.razorpay_signature,
          },
        })
          .then(() => resolve('paid'))
          .catch(reject);
      },
      modal: { ondismiss: () => resolve('dismissed') },
    });
    rzp.open();
  });
}

/** Local development: the mock provider "pays" when asked. */
export async function simulatePayment(result: CheckoutResult): Promise<void> {
  await api(`/store/checkout/${result.order.id}/simulate-payment`, {
    body: { t: result.accessToken },
  });
}

export function orderPath(result: {
  order: { id: string };
  accessToken: string;
}) {
  return `/orders/${result.order.id}?t=${encodeURIComponent(result.accessToken)}`;
}
