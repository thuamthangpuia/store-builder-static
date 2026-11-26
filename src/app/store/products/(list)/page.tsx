import { Suspense } from 'react';
import Loading from './loading';
import { Products } from './view';

export const metadata = { title: 'Products' };

export default function ProductsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Products />
    </Suspense>
  );
}
