'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { storeUrl, useSession } from '@/components/dash/session';
import {
  EmptyState,
  Notice,
  PageHeader,
  RowsSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
} from '@/components/dash/ui';
import { RichTextEditor } from '@/components/dash/RichTextEditor';
import { textToRichText, type RichTextDoc } from '@/lib/rich-text';

type Page = {
  id: string;
  slug: string;
  title: string;
  body: string;
  /** Formatted text; pages saved before it existed only have body. */
  content: RichTextDoc | null;
  published: boolean;
};
type Draft = {
  id?: string;
  slug: string;
  title: string;
  content: RichTextDoc | null;
  published: boolean;
};

/** A key that changes whenever a different draft is opened. */
let draftCounter = 0;

export default function PagesPage() {
  const { store } = useSession();
  const list = useApi<{ items: Page[] }>('/admin/pages');
  const action = useAction();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftKey, setDraftKey] = useState(0);

  function open(d: Draft) {
    setDraft(d);
    setDraftKey(++draftCounter);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const { id, ...rest } = draft;
    const body = { ...rest, slug: rest.slug || undefined };
    const ok = await action.run(
      () =>
        id
          ? api(`/admin/pages/${id}`, { method: 'PUT', body })
          : api('/admin/pages', { body }),
      'Page saved.'
    );
    if (ok) {
      setDraft(null);
      list.reload();
    }
  }

  async function remove(p: Page) {
    if (
      !(await confirm({
        title: `Delete “${p.title}”?`,
        body: 'The page and its footer link are removed. This can’t be undone.',
        confirm: 'Delete page',
        danger: true,
      }))
    )
      return;
    if (
      await action.run(
        () => api(`/admin/pages/${p.id}`, { method: 'DELETE' }),
        'Deleted.'
      )
    )
      list.reload();
  }

  return (
    <>
      <PageHeader
        title="Pages"
        description={
          <>
            About, shipping and refund policies, terms. Published pages are
            linked in your store&apos;s footer.
          </>
        }
      >
        {!draft && (
          <button
            className="btn"
            onClick={() =>
              open({ slug: '', title: '', content: null, published: true })
            }
          >
            New page
          </button>
        )}
      </PageHeader>
      <Notice error={list.error} />
      {draft && (
        <form className="card" onSubmit={save}>
          <div className="grid-2">
            <label className="field">
              <span>Title</span>
              <input
                className="input"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="field">
              <span>URL</span>
              <input
                className="input"
                placeholder="made from the title"
                value={draft.slug}
                onChange={(e) =>
                  setDraft({ ...draft, slug: e.target.value.toLowerCase() })
                }
              />
            </label>
          </div>
          <div className="field">
            <span>Content</span>
            <RichTextEditor
              key={draftKey}
              label="Page content"
              minHeight={260}
              value={draft.content}
              onChange={(content) =>
                setDraft((d) => (d ? { ...d, content } : d))
              }
            />
          </div>
          <label className="row small" style={{ marginBottom: 14 }}>
            <input
              type="checkbox"
              checked={draft.published}
              onChange={(e) =>
                setDraft({ ...draft, published: e.target.checked })
              }
            />
            Published
          </label>
          <div className="row">
            <button className="btn" disabled={action.busy}>
              Save page
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="card card-flush">
        <table className="table table-cards">
          <tbody>
            {list.data?.items.map((p) => (
              <tr key={p.id}>
                <td style={{ fontWeight: 600 }}>{p.title}</td>
                <td className="muted small">/pages/{p.slug}</td>
                <td>
                  {p.published ? (
                    <StatusBadge tone="success" label="Published" />
                  ) : (
                    <StatusBadge label="Hidden" />
                  )}
                </td>
                <td className="right">
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    {store && p.published && (
                      <a
                        className="btn btn-secondary btn-small"
                        href={storeUrl(store.hostname, `/pages/${p.slug}`)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View
                      </a>
                    )}
                    <button
                      className="btn btn-secondary btn-small"
                      onClick={() =>
                        open({
                          id: p.id,
                          slug: p.slug,
                          title: p.title,
                          published: p.published,
                          content: p.content ?? textToRichText(p.body),
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-danger btn-small"
                      onClick={() => remove(p)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.data && !list.error && <RowsSkeleton />}
        {list.data?.items.length === 0 && !draft && (
          <EmptyState
            action={
              <button
                type="button"
                className="btn"
                onClick={() =>
                  open({ slug: '', title: '', content: null, published: true })
                }
              >
                New page
              </button>
            }
          >
            No pages yet.
          </EmptyState>
        )}
      </div>
    </>
  );
}
