'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useApi } from '@/components/dash/ui';
import { ProductBuyBox } from '@/components/shop/ProductBuyBox';
import { ProductGrid } from '@/components/shop/ProductGrid';
import { useStore } from '@/components/shop/StoreShell';
import { Sections } from '@/components/shop/sections/Sections';
import type { StoreLayout } from '@/lib/sections';
import type { ProductDetail } from '@/lib/types';

/** A product page: the product template around the product details. */
export function Product() {
  const params = useSearchParams();
  const slug = params.get('slug') ?? '';
  const store = useStore();
  const { data: product, error } = useApi<ProductDetail>(
    `/store/products/${encodeURIComponent(slug)}`
  );
  const { data: layout } = useApi<StoreLayout>('/store/layout/product');

  useEffect(() => {
    document.title = `${product?.title ?? 'Product'} · ${store.name}`;
  }, [product, store.name]);

  if (error)
    return (
      <div className="wrap closed">
        <div>
          <h1>Product not found</h1>
          <p className="muted">It may have moved or is no longer available.</p>
          <Link href="/store/products" className="btn">
            See all products
          </Link>
        </div>
      </div>
    );
  if (!product || !layout) return <div style={{ minHeight: '100vh' }} />;

  const details = (
    <div className="wrap">
      <nav className="crumbs" style={{ marginTop: 20 }} aria-label="Breadcrumb">
        <Link href="/store/products">Products</Link>
        {product.category && (
          <>
            {' / '}
            <Link href={`/store/products?category=${product.category.slug}`}>
              {product.category.name}
            </Link>
          </>
        )}
      </nav>
      <ProductBuyBox
        key={product.id}
        product={product}
        acceptingOrders={store.acceptingOrders}
        initialVariantId={params.get('variant') ?? undefined}
      />
      {product.related.length > 0 && (
        <section className="section pdp-related" aria-labelledby="related">
          <div className="section-title">
            <h2 id="related">You may also like</h2>
            {product.category && (
              <Link
                href={`/store/products?category=${encodeURIComponent(product.category.slug)}`}
              >
                More in {product.category.name}
              </Link>
            )}
          </div>
          <ProductGrid items={product.related} />
        </section>
      )}
    </div>
  );
  return <Sections layout={layout} slots={{ product_details: details }} />;
}
