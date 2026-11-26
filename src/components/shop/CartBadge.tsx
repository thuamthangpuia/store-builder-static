'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Cart } from '@/lib/types';

export const CART_EVENT = 'cart:changed';

export function notifyCartChanged(cart?: Cart) {
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: cart }));
}

export function CartBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () =>
      api<Cart>('/store/cart')
        .then((c) => setCount(c.count))
        .catch(() => {});
    const onChange = (e: Event) => {
      const cart = (e as CustomEvent<Cart | undefined>).detail;
      if (cart) setCount(cart.count);
      else load();
    };
    load();
    window.addEventListener(CART_EVENT, onChange);
    return () => window.removeEventListener(CART_EVENT, onChange);
  }, []);

  return (
    <Link
      href="/store/cart"
      aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}
    >
      {/* The space keeps the visible text ("Cart 1") inside the label (WCAG 2.5.3). */}
      Cart
      {count > 0 && (
        <>
          {' '}
          <span className="cart-count">{count}</span>
        </>
      )}
    </Link>
  );
}
