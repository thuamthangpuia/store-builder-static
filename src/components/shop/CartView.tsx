'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { imageAt } from '@/lib/images';
import type { Cart } from '@/lib/types';
import { notifyCartChanged } from './CartBadge';

export function CartView() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Cart>('/store/cart')
      .then(setCart)
      .catch((err) => setError(errorText(err)));
  }, []);

  async function change(variantId: string, quantity: number) {
    setError(null);
    try {
      const next =
        quantity <= 0
          ? await api<Cart>(`/store/cart/items/${variantId}`, {
              method: 'DELETE',
            })
          : await api<Cart>(`/store/cart/items/${variantId}`, {
              method: 'PATCH',
              body: { quantity },
            });
      setCart(next);
      notifyCartChanged(next);
    } catch (err) {
      setError(errorText(err));
    }
  }

  if (!cart)
    return error ? (
      <div className="alert alert-error">{error}</div>
    ) : (
      // About a one-item cart's height, so the footer barely moves when it loads.
      <p className="muted" style={{ minHeight: '30vh' }}>
        Loading…
      </p>
    );
  if (cart.items.length === 0) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 48 }}>
        <p>Your cart is empty.</p>
        <Link href="/store/products" className="btn">
          Browse products
        </Link>
      </div>
    );
  }

  const problems = cart.items.some((i) => !i.available || !i.stockOk);

  return (
    <div className="two-col">
      <div>
        {error && <div className="alert alert-error">{error}</div>}
        {cart.items.map((i) => (
          <div key={i.variantId} className="line-item">
            {i.image ? (
              <img src={imageAt(i.image, 160)} alt="" />
            ) : (
              <div className="ph" />
            )}
            <div>
              <Link
                href={`/store/product/?slug=${i.productSlug}`}
                style={{ fontWeight: 600, textDecoration: 'none' }}
              >
                {i.title}
              </Link>
              {i.variantTitle && (
                <div className="muted small">{i.variantTitle}</div>
              )}
              <div className="small price">{money(i.unitPrice)} each</div>
              {!i.available && (
                <div className="small" style={{ color: '#a1251b' }}>
                  No longer available
                </div>
              )}
              {i.available && !i.stockOk && (
                <div className="small" style={{ color: '#a1251b' }}>
                  Only {i.maxQuantity} left. Lower the quantity.
                </div>
              )}
              <div className="row" style={{ marginTop: 6 }}>
                {i.type === 'physical' ? (
                  <div className="qty">
                    <button
                      type="button"
                      onClick={() => change(i.variantId, i.quantity - 1)}
                      aria-label="Fewer"
                    >
                      −
                    </button>
                    <span>{i.quantity}</span>
                    <button
                      type="button"
                      onClick={() => change(i.variantId, i.quantity + 1)}
                      disabled={i.quantity >= i.maxQuantity}
                      aria-label="More"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <span className="muted small">Digital download</span>
                )}
                <button
                  className="btn btn-secondary btn-small"
                  onClick={() => change(i.variantId, 0)}
                >
                  Remove
                </button>
              </div>
            </div>
            <div className="price" style={{ fontWeight: 600 }}>
              {money(i.lineTotal)}
            </div>
          </div>
        ))}
      </div>
      <div className="panel">
        <h2>Summary</h2>
        <table className="totals">
          <tbody>
            <tr>
              <td>Subtotal</td>
              <td>{money(cart.subtotal)}</td>
            </tr>
            <tr>
              <td className="muted small" colSpan={2}>
                Prices include GST.{' '}
                {cart.needsShipping
                  ? 'Shipping is worked out at checkout.'
                  : 'No shipping on downloads.'}
              </td>
            </tr>
          </tbody>
        </table>
        <Link
          href="/store/checkout"
          className="btn btn-block"
          style={{
            marginTop: 14,
            padding: 12,
            pointerEvents: problems ? 'none' : undefined,
            opacity: problems ? 0.5 : 1,
          }}
          aria-disabled={problems}
        >
          Checkout
        </Link>
      </div>
    </div>
  );
}
