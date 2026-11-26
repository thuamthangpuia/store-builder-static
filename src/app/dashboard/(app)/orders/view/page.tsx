'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { OrderDetail } from '@/components/dash/OrderDetail';

function Order() {
  return <OrderDetail id={useSearchParams().get('id') ?? ''} />;
}

/** /dashboard/orders/view/?id=…: one static page for every order, new ones too. */
export default function OrderPage() {
  return (
    <Suspense>
      <Order />
    </Suspense>
  );
}
