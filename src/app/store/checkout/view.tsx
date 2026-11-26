'use client';

import { CheckoutForm } from '@/components/shop/CheckoutForm';
import { useStore } from '@/components/shop/StoreShell';

export function Checkout() {
  const store = useStore();
  return (
    <div className="wrap">
      <h1 className="page-title">Checkout</h1>
      <CheckoutForm
        acceptingOrders={store.acceptingOrders}
        sellerState={store.stateCode}
        prepaid={store.paymentProvider !== null}
        cod={store.cod.enabled}
        demo
      />
    </div>
  );
}
