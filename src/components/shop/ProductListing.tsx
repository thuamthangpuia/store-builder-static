import Link from 'next/link';
import { storeApiOrNull } from '@/lib/api-server';
import type { ProductList, StoreInfo } from '@/lib/types';
import { ProductGrid } from '@/components/shop/ProductGrid';
import { SortSelect } from '@/components/shop/SortSelect';

export type ListingParams = {
  category?: string;
  q?: string;
  page?: string;
  sort?: string;
};

/**
 * The products list (the list template's product_listing section): title,
 * search and sort, category filter, the grid and pagination.
 */
export async function ProductListing({
  host,
  store,
  params: sp,
}: {
  host: string;
  store: StoreInfo;
  params: ListingParams;
}) {
  const page = Math.max(1, Number(sp.page) || 1);
  const query = new URLSearchParams({ page: String(page), limit: '24' });
  if (sp.category) query.set('category', sp.category);
  if (sp.q) query.set('q', sp.q);
  if (sp.sort === 'title') query.set('sort', 'title');

  const list = await storeApiOrNull<ProductList>(
    host,
    `/store/products?${query}`
  );
  const pages = list ? Math.ceil(list.total / list.limit) : 0;
  const link = (p: number) => {
    const q = new URLSearchParams(query);
    q.set('page', String(p));
    q.delete('limit');
    return `/products?${q}`;
  };

  return (
    <div className="wrap">
      <h1 className="page-title">
        {list?.category?.name ??
          (sp.q ? `Results for “${sp.q}”` : 'All products')}
      </h1>
      <form className="row" style={{ marginBottom: 24 }} action="/products">
        {sp.category && (
          <input type="hidden" name="category" value={sp.category} />
        )}
        <input
          className="input"
          style={{ maxWidth: 320 }}
          name="q"
          placeholder="Search"
          aria-label="Search products"
          defaultValue={sp.q ?? ''}
        />
        <SortSelect defaultValue={sp.sort ?? 'newest'} />
        <button className="btn btn-secondary" type="submit">
          Apply
        </button>
        <span className="spacer" />
        <div className="row small cat-links">
          <Link
            href="/products"
            style={{ fontWeight: sp.category ? 400 : 700 }}
          >
            All
          </Link>
          {store.categories.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              style={{ fontWeight: sp.category === c.slug ? 700 : 400 }}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </form>
      {list && list.items.length === 0 && sp.q ? (
        <p className="muted">
          Nothing matches “{sp.q}”.{' '}
          <Link
            href={
              sp.category
                ? `/products?category=${encodeURIComponent(sp.category)}`
                : '/products'
            }
          >
            Clear search
          </Link>
        </p>
      ) : list ? (
        <ProductGrid items={list.items} eager={4} />
      ) : (
        <p className="muted">That category doesn&apos;t exist.</p>
      )}
      {pages > 1 && (
        <div className="pager">
          {page > 1 && (
            <Link className="btn btn-secondary" href={link(page - 1)}>
              Previous
            </Link>
          )}
          <span className="muted" style={{ alignSelf: 'center' }}>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link className="btn btn-secondary" href={link(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
