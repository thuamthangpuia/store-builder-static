'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { dateTime, money } from '@/lib/format';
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
  number: number;
  status: string;
  customerName: string | null;
  email: string;
  total: number;
  refundedTotal: number;
  paymentMethod: 'prepaid' | 'cod';
  needsAttention: boolean;
  createdAt: string;
};

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'To ship' },
  { value: 'awaiting_confirmation', label: 'COD to confirm' },
  { value: 'pending_payment', label: 'Awaiting payment' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'fulfilled', label: 'Fulfilled' },
  { value: 'refunded', label: 'Refunded' },
];

export default function OrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get('status') ?? 'all');
  const [attention, setAttention] = useState(params.get('attention') === '1');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const query = new URLSearchParams({ status, limit: '100' });
  if (attention) query.set('attention', '1');
  if (search) query.set('q', search);
  const list = useApi<{ items: Row[]; total: number }>(
    `/admin/orders?${query}`
  );

  return (
    <>
      <PageHeader
        title="Orders"
        description="Confirm, ship and refund your store's orders."
      />
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {TABS.map((t) => (
            <button
              key={t.value}
              className={status === t.value && !attention ? 'active' : ''}
              onClick={() => {
                setStatus(t.value);
                setAttention(false);
              }}
            >
              {t.label}
            </button>
          ))}
          <button
            className={attention ? 'active' : ''}
            onClick={() => {
              setAttention(true);
              setStatus('all');
            }}
          >
            Needs attention
          </button>
        </div>
        <span className="spacer" />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <input
            className="input"
            style={{ width: 240 }}
            placeholder="Order #, email or name"
            aria-label="Search orders"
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
              <th>Order</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Status</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((o) => (
              <tr
                key={o.id}
                className="clickable"
                onClick={() =>
                  router.push(`/dashboard/orders/view/?id=${o.id}`)
                }
              >
                <td>
                  <Link
                    href={`/dashboard/orders/view/?id=${o.id}`}
                    style={{ fontWeight: 600 }}
                  >
                    #{o.number}
                  </Link>
                  {o.needsAttention && (
                    <>
                      {' '}
                      <StatusBadge tone="danger" label="Needs attention" />
                    </>
                  )}
                </td>
                <td className="small" data-label="Date">
                  {dateTime(o.createdAt)}
                </td>
                <td data-label="Customer">
                  {o.customerName ?? '—'}
                  <div className="muted small">{o.email}</div>
                </td>
                <td data-label="Status">
                  <StatusBadge status={o.status} />
                  {o.paymentMethod === 'cod' && (
                    <>
                      {' '}
                      <StatusBadge label="COD" />
                    </>
                  )}
                </td>
                <td className="num" data-label="Total">
                  {money(o.total)}
                  {o.refundedTotal > 0 && (
                    <div className="muted small">−{money(o.refundedTotal)}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data?.items.length === 0 &&
          (status !== 'all' || attention || search ? (
            <EmptyState
              action={
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStatus('all');
                    setAttention(false);
                    setQ('');
                    setSearch('');
                  }}
                >
                  Clear filters
                </button>
              }
            >
              No orders match these filters.
            </EmptyState>
          ) : (
            <EmptyState>
              No orders yet. They show up here as soon as a shopper checks out.
            </EmptyState>
          ))}
        {!list.data && !list.error && <RowsSkeleton />}
      </div>
    </>
  );
}
