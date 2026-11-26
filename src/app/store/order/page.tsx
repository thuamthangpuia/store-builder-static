import { Suspense } from 'react';
import { OrderView } from './view';

export const metadata = { title: 'Your order' };

/** /store/order/?id=…: one static page for every order, new ones too. */
export default function OrderPage() {
  return (
    <Suspense>
      <OrderView />
    </Suspense>
  );
}
