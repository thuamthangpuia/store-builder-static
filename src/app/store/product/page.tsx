import { Suspense } from 'react';
import { Product } from './view';

export const metadata = { title: 'Product' };

/** /store/product/?slug=…: one static page for every product, new ones too. */
export default function ProductPage() {
  return (
    <Suspense>
      <Product />
    </Suspense>
  );
}
