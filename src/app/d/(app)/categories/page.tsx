'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import {
  EmptyState,
  Notice,
  PageHeader,
  RowsSkeleton,
  useAction,
  useApi,
  useConfirm,
} from '@/components/dash/ui';
import { ImageField } from '@/components/dash/site/fields';
import { imageAt } from '@/lib/images';

type Category = {
  id: string;
  name: string;
  slug: string;
  position: number;
  imageUrl: string | null;
  productCount: number;
};

export default function CategoriesPage() {
  const list = useApi<{ items: Category[] }>('/admin/categories');
  const action = useAction();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{
    id: string;
    name: string;
    slug: string;
    position: number;
    imageUrl: string | null;
  } | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = list.data?.items.length ?? 0;
    if (
      await action.run(
        () => api('/admin/categories', { body: { name, position: n } }),
        'Category added.'
      )
    ) {
      setName('');
      list.reload();
    }
  }

  async function save() {
    if (!editing) return;
    const { id, ...body } = editing;
    if (
      await action.run(
        () => api(`/admin/categories/${id}`, { method: 'PUT', body }),
        'Saved.'
      )
    ) {
      setEditing(null);
      list.reload();
    }
  }

  async function remove(c: Category) {
    if (
      !(await confirm({
        title: `Delete “${c.name}”?`,
        body: 'Its products stay, without a category.',
        confirm: 'Delete category',
        danger: true,
      }))
    )
      return;
    if (
      await action.run(
        () => api(`/admin/categories/${c.id}`, { method: 'DELETE' }),
        'Deleted.'
      )
    )
      list.reload();
  }

  return (
    <>
      <PageHeader
        title="Categories"
        description="Group products for the store's menu, filters and category tiles."
      />
      <Notice error={list.error} />
      <form className="card row" onSubmit={add}>
        <input
          className="input"
          style={{ flex: 1 }}
          required
          id="new-category"
          placeholder="New category name"
          aria-label="New category name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn" disabled={action.busy}>
          Add
        </button>
      </form>
      <div className="card card-flush">
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>URL</th>
              <th className="num">Order</th>
              <th className="num">Products</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((c) =>
              editing?.id === c.id ? (
                <tr key={c.id} className="editing">
                  <td>
                    <ImageField
                      owner="category"
                      path={['imageUrl']}
                      label="Tile photo"
                      hint="Shown on the store's category tiles."
                      value={editing.imageUrl}
                      onChange={(imageUrl) =>
                        setEditing({ ...editing, imageUrl })
                      }
                    />
                  </td>
                  <td data-label="Name">
                    <input
                      className="input"
                      aria-label="Name"
                      value={editing.name}
                      onChange={(e) =>
                        setEditing({ ...editing, name: e.target.value })
                      }
                    />
                  </td>
                  <td data-label="URL">
                    <input
                      className="input"
                      aria-label="Slug"
                      value={editing.slug}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          slug: e.target.value.toLowerCase(),
                        })
                      }
                    />
                  </td>
                  <td className="num" data-label="Order">
                    <input
                      className="input"
                      style={{ width: 70 }}
                      inputMode="numeric"
                      aria-label="Position"
                      value={editing.position}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          position: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </td>
                  <td className="num" data-label="Products">
                    {c.productCount}
                  </td>
                  <td className="right">
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-small"
                        onClick={save}
                        disabled={action.busy}
                      >
                        Save
                      </button>
                      <button
                        className="btn btn-secondary btn-small"
                        onClick={() => setEditing(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr key={c.id}>
                  <td className="cell-thumb">
                    {c.imageUrl ? (
                      <img
                        src={imageAt(c.imageUrl, 160)}
                        alt=""
                        className="cat-thumb"
                      />
                    ) : (
                      <span className="muted small">None</span>
                    )}
                  </td>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td className="muted small" data-label="URL">
                    /products?category={c.slug}
                  </td>
                  <td className="num" data-label="Order">
                    {c.position}
                  </td>
                  <td className="num" data-label="Products">
                    {c.productCount}
                  </td>
                  <td className="right">
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-secondary btn-small"
                        onClick={() =>
                          setEditing({
                            id: c.id,
                            name: c.name,
                            slug: c.slug,
                            position: c.position,
                            imageUrl: c.imageUrl,
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-danger btn-small"
                        onClick={() => remove(c)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
        {!list.data && !list.error && <RowsSkeleton />}
        {list.data?.items.length === 0 && (
          <EmptyState
            action={
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => document.getElementById('new-category')?.focus()}
              >
                Add a category
              </button>
            }
          >
            No categories yet. Shoppers can filter products by category.
          </EmptyState>
        )}
      </div>
    </>
  );
}
