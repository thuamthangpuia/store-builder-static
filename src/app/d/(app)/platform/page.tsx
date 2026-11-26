'use client';

import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { storeUrl, useSession } from '@/components/dash/session';
import {
  Notice,
  PageHeader,
  RowsSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
} from '@/components/dash/ui';

type Store = {
  id: string;
  name: string;
  slug: string;
  hostname: string;
  status: 'active' | 'suspended';
  published: boolean;
  plan: string;
  createdAt: string;
  products: number;
  paidOrders: number;
};

export default function PlatformPage() {
  const { user } = useSession();
  const list = useApi<{ items: Store[] }>(
    user.isPlatformAdmin ? '/platform/stores' : null
  );
  const action = useAction();
  const confirm = useConfirm();

  if (!user.isPlatformAdmin) return <Notice error="Platform admins only." />;

  async function setStatus(s: Store, status: Store['status']) {
    const verb = status === 'suspended' ? 'Suspend' : 'Reactivate';
    if (
      !(await confirm({
        title: `${verb} ${s.name}?`,
        body:
          status === 'suspended'
            ? 'Its storefront goes offline immediately.'
            : 'Its storefront comes back online.',
        confirm: verb,
        danger: status === 'suspended',
      }))
    )
      return;
    if (
      await action.run(
        () =>
          api(`/platform/stores/${s.id}`, {
            method: 'PATCH',
            body: { status },
          }),
        `${s.name}: ${status === 'suspended' ? 'suspended' : 'active again'}.`
      )
    ) {
      list.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="All stores"
        description="Every store on the platform. Suspending one takes its storefront offline."
      />
      <Notice error={list.error} />
      <div className="card card-flush">
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Store</th>
              <th>Status</th>
              <th>Plan</th>
              <th className="num">Products</th>
              <th className="num">Paid orders</th>
              <th>Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name}</strong>
                  <div className="small">
                    <a
                      href={storeUrl(s.hostname)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {s.hostname}
                    </a>
                  </div>
                </td>
                <td data-label="Status">
                  <StatusBadge status={s.status} />{' '}
                  {s.published ? (
                    <StatusBadge tone="success" label="Open" />
                  ) : (
                    <StatusBadge label="Closed" />
                  )}
                </td>
                <td className="small" data-label="Plan">
                  {s.plan}
                </td>
                <td className="num" data-label="Products">
                  {s.products}
                </td>
                <td className="num" data-label="Paid orders">
                  {s.paidOrders}
                </td>
                <td className="small" data-label="Created">
                  {date(s.createdAt)}
                </td>
                <td className="right">
                  {s.status === 'active' ? (
                    <button
                      className="btn btn-danger btn-small"
                      onClick={() => setStatus(s, 'suspended')}
                    >
                      Suspend
                    </button>
                  ) : (
                    <button
                      className="btn btn-secondary btn-small"
                      onClick={() => setStatus(s, 'active')}
                    >
                      Reactivate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.data && !list.error && <RowsSkeleton />}
      </div>
    </>
  );
}
