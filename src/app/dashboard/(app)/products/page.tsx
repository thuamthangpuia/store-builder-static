'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { money } from '@/lib/format';
import { imageAt } from '@/lib/images';
import {
  EmptyState,
  Notice,
  PageHeader,
  RowsSkeleton,
  StatusBadge,
  useApi,
} from '@/components/dash/ui';

type Row = {
  id: string;
  title: string;
  slug: string;
  type: 'physical' | 'digital';
  status: string;
  featured: boolean;
  variantCount: number;
  minPrice: number;
  stock: number | null;
  image: string | null;
  category: { id: string; name: string } | null;
  missingFiles: number;
};

const FILTERS = ['all', 'active', 'draft', 'archived'] as const;

export default function ProductsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<(typeof FILTERS)[number]>('all');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const categories = useApi<{ items: { id: string; name: string }[] }>(
    '/admin/categories'
  );
  const query = new URLSearchParams({ status });
  if (search) query.set('q', search);
  if (category) query.set('category', category);
  const list = useApi<{ items: Row[]; total: number }>(
    `/admin/products?${query}`
  );

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything you sell, with its price and stock."
      >
        <Link href="/dashboard/products/new" className="btn">
          Add product
        </Link>
      </PageHeader>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {FILTERS.map((f) => (
            <button
              key={f}
              className={status === f ? 'active' : ''}
              onClick={() => setStatus(f)}
            >
              {f[0]!.toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <select
          className="select"
          style={{ width: 'auto' }}
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.data?.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">No category</option>
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <input
            className="input"
            style={{ width: 240 }}
            placeholder="Search products"
            aria-label="Search products"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </form>
      </div>
      <Notice error={list.error} />
      <div className="card card-flush">
        <table className="table table-cards">
          <thead>
            <tr>
              <th style={{ width: 56 }} />
              <th>Product</th>
              <th>Status</th>
              <th>Category</th>
              <th>Type</th>
              <th className="num">Stock</th>
              <th className="num">Price</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((p) => (
              <tr
                key={p.id}
                className="clickable"
                onClick={() =>
                  router.push(`/dashboard/products/edit/?id=${p.id}`)
                }
              >
                <td className="cell-thumb">
                  {p.image ? (
                    <img
                      className="thumb"
                      src={imageAt(p.image, 160)}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <div className="thumb" />
                  )}
                </td>
                <td>
                  <Link
                    href={`/dashboard/products/edit/?id=${p.id}`}
                    style={{ fontWeight: 600, textDecoration: 'none' }}
                  >
                    {p.title}
                  </Link>
                  {p.featured && (
                    <>
                      {' '}
                      <StatusBadge tone="info" label="Featured" />
                    </>
                  )}
                  <div className="muted small">
                    {p.variantCount} variant{p.variantCount === 1 ? '' : 's'}
                  </div>
                </td>
                <td data-label="Status">
                  <StatusBadge status={p.status} />
                </td>
                <td className="small" data-label="Category">
                  {p.category?.name ?? <span className="muted">None</span>}
                </td>
                <td className="small" data-label="Type">
                  {p.type === 'digital' ? 'Digital' : 'Physical'}
                  {p.missingFiles > 0 && (
                    <div>
                      <StatusBadge
                        tone="warning"
                        label="No file"
                        title="Shoppers can buy this but would get nothing to download"
                      />
                    </div>
                  )}
                </td>
                <td className="num" data-label="Stock">
                  {p.stock === null ? '∞' : p.stock}
                </td>
                <td className="num" data-label="Price">
                  {p.variantCount > 1
                    ? `from ${money(p.minPrice)}`
                    : money(p.minPrice)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data?.items.length === 0 &&
          (status === 'all' && !category && !search ? (
            <EmptyState
              action={
                <Link href="/dashboard/products/new" className="btn">
                  Add product
                </Link>
              }
            >
              No products yet.
            </EmptyState>
          ) : (
            <EmptyState
              action={
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStatus('all');
                    setCategory('');
                    setQ('');
                    setSearch('');
                  }}
                >
                  Clear filters
                </button>
              }
            >
              No products match these filters.
            </EmptyState>
          ))}
        {!list.data && !list.error && <RowsSkeleton />}
      </div>
    </>
  );
}
