'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ProductEditor } from '@/components/dash/ProductEditor';

function Editor() {
  const id = useSearchParams().get('id') ?? '';
  // A new editor for another product, not the last one's form.
  return <ProductEditor key={id} id={id} />;
}

/** /dashboard/products/edit/?id=…: one static page for every product. */
export default function EditProductPage() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}
