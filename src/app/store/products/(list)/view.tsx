'use client';

import { useSearchParams } from 'next/navigation';
import { useApi } from '@/components/dash/ui';
import { ProductListing } from '@/components/shop/ProductListing';
import { Sections } from '@/components/shop/sections/Sections';
import type { StoreLayout } from '@/lib/sections';
import Loading from './loading';

/** Products and category pages: the list template around the listing. */
export function Products() {
  const sp = useSearchParams();
  const { data: layout } = useApi<StoreLayout>('/store/layout/list');
  if (!layout) return <Loading />;
  return (
    <Sections
      layout={layout}
      slots={{
        product_listing: (
          <ProductListing
            params={{
              category: sp.get('category') ?? undefined,
              q: sp.get('q') ?? undefined,
              page: sp.get('page') ?? undefined,
              sort: sp.get('sort') ?? undefined,
            }}
          />
        ),
      }}
    />
  );
}
