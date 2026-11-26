import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { requireLayout, requireStore, storeApiOrNull } from '@/lib/api-server';
import type { ProductDetail } from '@/lib/types';
import { ProductBuyBox } from '@/components/shop/ProductBuyBox';
import { ProductGrid } from '@/components/shop/ProductGrid';
import { Sections } from '@/components/shop/sections/Sections';

type Props = {
  params: Promise<{ host: string; slug: string }>;
  searchParams: Promise<{ variant?: string }>;
};

/** Once per request for both the metadata and the page. */
const getProduct = cache((host: string, slug: string) =>
  storeApiOrNull<ProductDetail>(
    host,
    `/store/products/${encodeURIComponent(slug)}`
  )
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { host, slug } = await params;
  const p = await getProduct(decodeURIComponent(host), slug);
  return {
    title: p?.title ?? 'Product not found',
    description: p?.description.slice(0, 160),
  };
}

/** A product page: the product template around the product details. */
export default async function ProductPage({ params, searchParams }: Props) {
  const { host: rawHost, slug } = await params;
  const { variant } = await searchParams;
  const host = decodeURIComponent(rawHost);
  const [store, product, layout] = await Promise.all([
    requireStore(host),
    getProduct(host, slug),
    requireLayout(host, 'product'),
  ]);
  if (!product) notFound();

  const details = (
    <div className="wrap">
      <nav className="crumbs" style={{ marginTop: 20 }} aria-label="Breadcrumb">
        <Link href="/products">Products</Link>
        {product.category && (
          <>
            {' / '}
            <Link href={`/products?category=${product.category.slug}`}>
              {product.category.name}
            </Link>
          </>
        )}
      </nav>
      <ProductBuyBox
        product={product}
        acceptingOrders={store.acceptingOrders}
        initialVariantId={variant}
      />
      {product.related.length > 0 && (
        <section className="section pdp-related" aria-labelledby="related">
          <div className="section-title">
            <h2 id="related">You may also like</h2>
            {product.category && (
              <Link
                href={`/products?category=${encodeURIComponent(product.category.slug)}`}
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
