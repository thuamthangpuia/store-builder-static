'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import {
  checkEmail,
  checkPhone,
  checkPincode,
  checkRequired,
} from '@/lib/validation';
import {
  orderPath,
  rememberPayment,
  type CheckoutResponse,
  type CheckoutResult,
} from '@/lib/payment';
import type { Cart, Customer } from '@/lib/types';
import { notifyCartChanged } from './CartBadge';
import { PaymentPanel } from './PaymentPanel';

type Quote = {
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  cod: { available: boolean; fee: number; reason?: string };
};

type Field =
  'email' | 'phone' | 'name' | 'line1' | 'city' | 'stateCode' | 'pincode';

/** In form order: the first one with an error gets focus on submit. */
const FIELDS: Field[] = [
  'email',
  'phone',
  'name',
  'line1',
  'city',
  'stateCode',
  'pincode',
];

const STATE_OPTIONS = Object.entries(INDIAN_STATES).sort((a, b) =>
  a[1].localeCompare(b[1])
);

// Demo mode fills in everything but the email, so trying checkout is quick.
const DEMO_DETAILS = {
  name: 'Demo Shopper',
  phone: '9876543210',
  line1: '42, 4th Cross, Indiranagar',
  line2: 'Near the metro station',
  city: 'Bengaluru',
  stateCode: '29',
  pincode: '560038',
};

export function CheckoutForm({
  acceptingOrders,
  sellerState,
  prepaid,
  cod,
  demo = false,
}: {
  acceptingOrders: boolean;
  sellerState: string | null;
  /** The store has a payment account for UPI / cards. */
  prepaid: boolean;
  /** The store offers cash on delivery (this cart may still not qualify). */
  cod: boolean;
  /** Demo mode: prefill the sample details. */
  demo?: boolean;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<'prepaid' | 'cod'>(
    prepaid ? 'prepaid' : 'cod'
  );
  const [form, setForm] = useState({
    email: '',
    name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    stateCode: sellerState ?? '',
    pincode: '',
    ...(demo && DEMO_DETAILS),
  });
  // Per-field messages: shown once a field is left or on submit, then kept
  // up to date as the shopper types.
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  function check(k: Field, v: string): string | null {
    const shipping = cart?.needsShipping ?? true;
    switch (k) {
      case 'email':
        return checkEmail(v);
      case 'phone':
        return checkPhone(v, shipping);
      case 'name':
        return checkRequired(v, 'Enter your full name');
      case 'stateCode':
        return checkRequired(v, 'Choose a state');
      case 'line1':
        return shipping ? checkRequired(v, 'Enter your address') : null;
      case 'city':
        return shipping ? checkRequired(v, 'Enter your city') : null;
      case 'pincode':
        return shipping ? checkPincode(v) : null;
    }
  }

  const setFieldError = (k: Field, message: string | null) =>
    setErrors((e) => ({ ...e, [k]: message ?? undefined }));

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const v = e.target.value;
      setForm((f) => ({ ...f, [k]: v }));
      if (k !== 'line2' && errors[k]) setFieldError(k, check(k, v));
    };

  /** id, blur check and ARIA wiring for a field (hint: id of its help text). */
  const fieldProps = (k: Field, hint?: string) => ({
    id: `co-${k}`,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
      setFieldError(k, check(k, e.target.value)),
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby':
      [errors[k] ? `co-${k}-err` : '', hint ?? ''].filter(Boolean).join(' ') ||
      undefined,
  });

  const errorFor = (k: Field) =>
    errors[k] ? (
      <span id={`co-${k}-err`} className="field-error">
        {errors[k]}
      </span>
    ) : null;

  useEffect(() => {
    api<Cart>('/store/cart')
      .then(setCart)
      .catch((err) => setError(errorText(err)));
    // Logged-in shoppers get their details filled in.
    api<{ customer: Customer }>('/store/auth/me')
      .then(({ customer }) =>
        setForm((f) => ({
          ...f,
          email: customer.email,
          name: customer.name ?? f.name,
          phone: customer.phone ?? f.phone,
        }))
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.stateCode || !cart || cart.items.length === 0) return;
    api<Quote>('/store/checkout/quote', { body: { stateCode: form.stateCode } })
      .then(setQuote)
      .catch(() => setQuote(null));
  }, [form.stateCode, cart]);

  const codOk = Boolean(quote?.cod.available);
  const useCod = method === 'cod' && codOk;
  const codFee = useCod ? (quote?.cod.fee ?? 0) : 0;
  const canPay = prepaid || codOk;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cart) return;
    const found = Object.fromEntries(
      FIELDS.map((k) => [k, check(k, form[k]) ?? undefined])
    ) as Partial<Record<Field, string>>;
    setErrors(found);
    const first = FIELDS.find((k) => found[k]);
    if (first) {
      document.getElementById(`co-${first}`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = {
        email: form.email,
        name: form.name,
        phone: form.phone || undefined,
        stateCode: form.stateCode,
        paymentMethod: useCod ? 'cod' : 'prepaid',
        shippingAddress: cart.needsShipping
          ? {
              name: form.name,
              phone: form.phone,
              line1: form.line1,
              line2: form.line2 || undefined,
              city: form.city,
              stateCode: form.stateCode,
              pincode: form.pincode,
            }
          : undefined,
      };
      const res = await api<CheckoutResponse>('/store/checkout', { body });
      notifyCartChanged();
      if (res.paymentMethod === 'cod') {
        // Nothing to pay now: the order page says what happens next.
        router.push(orderPath(res));
        return;
      }
      rememberPayment(res);
      setResult(res);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!acceptingOrders) {
    return (
      <div className="alert alert-info">
        This store isn&apos;t taking orders yet.
      </div>
    );
  }
  if (!cart)
    return error ? (
      <div className="alert alert-error" role="alert">
        {error}
      </div>
    ) : (
      // Reserve the screen so the footer does not jump when the cart loads.
      <p className="muted" style={{ minHeight: '100vh' }}>
        Loading…
      </p>
    );
  if (cart.items.length === 0 && !result) {
    return (
      <p>
        Your cart is empty. <Link href="/products">Keep shopping</Link>
      </p>
    );
  }

  if (result) {
    const done = () => router.push(orderPath(result));
    return (
      <div style={{ maxWidth: 460 }}>
        <PaymentPanel result={result} onPaid={done} onDismiss={done} />
      </div>
    );
  }

  return (
    <form className="two-col checkout" onSubmit={submit} noValidate>
      <div>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <h2 style={{ fontSize: 18 }}>Contact</h2>
        <div className="grid-2">
          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              required
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              {...fieldProps('email', demo ? 'co-email-hint' : undefined)}
            />
            {errorFor('email')}
            {demo && (
              <small id="co-email-hint">
                Use your real email — your receipt is sent there.
              </small>
            )}
          </label>
          <label className="field">
            <span>Phone</span>
            <input
              className="input"
              type="tel"
              required={cart.needsShipping}
              value={form.phone}
              onChange={set('phone')}
              autoComplete="tel"
              inputMode="tel"
              placeholder="10-digit mobile"
              {...fieldProps('phone')}
            />
            {errorFor('phone')}
          </label>
        </div>
        <label className="field">
          <span>Full name</span>
          <input
            className="input"
            required
            value={form.name}
            onChange={set('name')}
            autoComplete="name"
            {...fieldProps('name')}
          />
          {errorFor('name')}
        </label>

        <h2 style={{ fontSize: 18, marginTop: 10 }}>
          {cart.needsShipping ? 'Delivery address' : 'Billing state'}
        </h2>
        {cart.needsShipping && (
          <>
            <label className="field">
              <span>Address</span>
              <input
                className="input"
                required
                value={form.line1}
                onChange={set('line1')}
                autoComplete="address-line1"
                {...fieldProps('line1')}
              />
              {errorFor('line1')}
            </label>
            <label className="field">
              <span>Apartment, landmark (optional)</span>
              <input
                className="input"
                value={form.line2}
                onChange={set('line2')}
                autoComplete="address-line2"
              />
            </label>
          </>
        )}
        <div className={cart.needsShipping ? 'grid-3' : ''}>
          {cart.needsShipping && (
            <label className="field">
              <span>City</span>
              <input
                className="input"
                required
                value={form.city}
                onChange={set('city')}
                autoComplete="address-level2"
                {...fieldProps('city')}
              />
              {errorFor('city')}
            </label>
          )}
          <label className="field">
            <span>State</span>
            <select
              className="select"
              required
              value={form.stateCode}
              onChange={set('stateCode')}
              autoComplete="address-level1"
              {...fieldProps(
                'stateCode',
                cart.needsShipping ? undefined : 'co-stateCode-hint'
              )}
            >
              <option value="" disabled>
                Choose a state
              </option>
              {STATE_OPTIONS.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
            {errorFor('stateCode')}
            {!cart.needsShipping && (
              <small id="co-stateCode-hint">Used to work out GST.</small>
            )}
          </label>
          {cart.needsShipping && (
            <label className="field">
              <span>PIN code</span>
              <input
                className="input"
                required
                inputMode="numeric"
                pattern="[1-9][0-9]{5}"
                value={form.pincode}
                onChange={set('pincode')}
                autoComplete="postal-code"
                maxLength={6}
                {...fieldProps('pincode')}
              />
              {errorFor('pincode')}
            </label>
          )}
        </div>
      </div>

      <div className="panel checkout-summary">
        <h2>Order summary</h2>
        {cart.items.map((i) => (
          <div
            key={i.variantId}
            className="row small"
            style={{ marginBottom: 8 }}
          >
            <span style={{ flex: 1 }}>
              {i.quantity} × {i.title}
              {i.variantTitle ? ` (${i.variantTitle})` : ''}
            </span>
            <span className="price">{money(i.lineTotal)}</span>
          </div>
        ))}
        <table className="totals" style={{ marginTop: 10 }}>
          <tbody>
            <tr>
              <td>Subtotal</td>
              <td>{money(quote?.subtotal ?? cart.subtotal)}</td>
            </tr>
            {cart.needsShipping && (
              <tr>
                <td>Shipping</td>
                <td>
                  {quote
                    ? quote.shippingTotal === 0
                      ? 'Free'
                      : money(quote.shippingTotal)
                    : '—'}
                </td>
              </tr>
            )}
            {codFee > 0 && (
              <tr>
                <td>Cash on delivery fee</td>
                <td>{money(codFee)}</td>
              </tr>
            )}
            {quote && (
              <tr className="muted small">
                <td>Includes {quote.igst > 0 ? 'IGST' : 'CGST + SGST'}</td>
                <td>{money(quote.taxTotal)}</td>
              </tr>
            )}
            <tr className="grand">
              <td>Total</td>
              <td>{money((quote?.total ?? cart.subtotal) + codFee)}</td>
            </tr>
          </tbody>
        </table>

        {cod && cart.needsShipping && (
          <fieldset className="pay-methods">
            <legend>Payment</legend>
            {prepaid && (
              <label className="pay-method">
                <input
                  type="radio"
                  name="payment"
                  checked={!useCod}
                  onChange={() => setMethod('prepaid')}
                />
                <span>
                  Pay now
                  <small className="muted">UPI, cards, net banking</small>
                </span>
              </label>
            )}
            <label className={`pay-method${codOk ? '' : ' disabled'}`}>
              <input
                type="radio"
                name="payment"
                disabled={!codOk}
                checked={useCod}
                onChange={() => setMethod('cod')}
              />
              <span>
                Cash on delivery
                {quote?.cod.fee ? ` (+${money(quote.cod.fee)})` : ''}
                <small className="muted">
                  {!form.stateCode
                    ? 'Choose your state to check'
                    : quote && !quote.cod.available
                      ? quote.cod.reason
                      : 'Pay the courier when it arrives'}
                </small>
              </span>
            </label>
          </fieldset>
        )}
        {!canPay && quote && (
          <div className="alert alert-error small" style={{ marginTop: 12 }}>
            {quote.cod.reason ?? "This order can't be paid for online."}
          </div>
        )}

        <button
          className="btn btn-block"
          style={{ marginTop: 16, padding: 12 }}
          disabled={busy || (quote !== null && !canPay)}
        >
          {busy
            ? 'Placing order…'
            : useCod
              ? 'Place order (pay on delivery)'
              : 'Continue to payment'}
        </button>
        <p className="muted small" style={{ marginBottom: 0 }}>
          Already have an account? <Link href="/account">Log in</Link> to see
          this order later.
        </p>
      </div>
    </form>
  );
}
