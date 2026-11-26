'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { dateTime } from '@/lib/format';
import { RETURN_REASON_LABELS, RETURN_STATUS_LABELS } from '@/lib/policies';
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
  type: 'refund' | 'exchange';
  status: string;
  reason: string;
  createdAt: string;
  orderId: string;
  orderNumber: number;
  customerName: string | null;
  paymentMethod: 'prepaid' | 'cod';
  itemCount: number;
};

const TABS = [
  { value: 'open', label: 'Open' },
  { value: 'requested', label: 'To review' },
  { value: 'approved', label: 'On the way back' },
  { value: 'received', label: 'Received' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All' },
];

export default function ReturnsPage() {
  const router = useRouter();
  const [status, setStatus] = useState('open');
  const list = useApi<{ items: Row[]; total: number }>(
    `/admin/returns?status=${status}&limit=100`
  );

  return (
    <>
      <PageHeader
        title="Returns"
        description="Return and exchange requests from shoppers."
      />
      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.value}
            className={status === t.value ? 'active' : ''}
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Notice error={list.error} />
      <div className="card card-flush">
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Request</th>
              <th>Date</th>
              <th>Order</th>
              <th>Type</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((r) => (
              <tr
                key={r.id}
                className="clickable"
                onClick={() => router.push(`/returns/${r.id}`)}
              >
                <td>
                  <Link href={`/returns/${r.id}`} style={{ fontWeight: 600 }}>
                    R{r.number}
                  </Link>
                  <div className="muted small">
                    {r.itemCount} item{r.itemCount === 1 ? '' : 's'}
                  </div>
                </td>
                <td className="small" data-label="Date">
                  {dateTime(r.createdAt)}
                </td>
                <td data-label="Order">
                  #{r.orderNumber}
                  <div className="muted small">
                    {r.customerName ?? '—'}
                    {r.paymentMethod === 'cod' ? ' · COD' : ''}
                  </div>
                </td>
                <td data-label="Type">
                  {r.type === 'exchange' ? 'Exchange' : 'Refund'}
                </td>
                <td className="small" data-label="Reason">
                  {RETURN_REASON_LABELS[r.reason] ?? r.reason}
                </td>
                <td data-label="Status">
                  <StatusBadge
                    status={r.status}
                    label={RETURN_STATUS_LABELS[r.status]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.data && !list.error && <RowsSkeleton />}
        {list.data?.items.length === 0 && (
          <EmptyState
            action={
              status !== 'all' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStatus('all')}
                >
                  Show all requests
                </button>
              )
            }
          >
            No return requests here. Shoppers ask for returns from their order
            page, within the window your policy allows.
          </EmptyState>
        )}
      </div>
    </>
  );
}
