import Link from 'next/link';
import { ProductGrid } from '@/components/shop/ProductGrid';
import type { SectionOf, StoreLayout } from '@/lib/sections';
import { EmptySection } from './EmptySection';

export function ProductGridSection({
  section,
  layout,
  preview,
}: {
  section: SectionOf<'product_grid'>;
  layout: StoreLayout;
  preview: boolean;
}) {
  const { title, source } = section.settings;
  const items = layout.data.products[section.id] ?? [];
  if (items.length === 0)
    return preview ? (
      <EmptySection
        label={`${title || 'Product grid'}: no products to show yet`}
      />
    ) : null;
  // Featured and newest come from the whole catalog: link to it.
  const viewAll = source !== 'category';
  return (
    <section className="section wrap">
      {(title || viewAll) && (
        <div className="section-title">
          <h2>{title}</h2>
          {viewAll && <Link href="/store/products">View all</Link>}
        </div>
      )}
      <ProductGrid items={items} />
    </section>
  );
}
