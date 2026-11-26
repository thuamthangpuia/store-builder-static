import { requireLayout, requireStore } from '@/lib/api-server';
import {
  ProductListing,
  type ListingParams,
} from '@/components/shop/ProductListing';
import { Sections } from '@/components/shop/sections/Sections';

type Props = {
  params: Promise<{ host: string }>;
  searchParams: Promise<ListingParams>;
};

export const metadata = { title: 'Products' };

/** Products and category pages: the list template around the listing. */
export default async function ProductsPage({ params, searchParams }: Props) {
  const host = decodeURIComponent((await params).host);
  const [store, layout, sp] = await Promise.all([
    requireStore(host),
    requireLayout(host, 'list'),
    searchParams,
  ]);
  return (
    <Sections
      layout={layout}
      slots={{
        product_listing: (
          <ProductListing host={host} store={store} params={sp} />
        ),
      }}
    />
  );
}
