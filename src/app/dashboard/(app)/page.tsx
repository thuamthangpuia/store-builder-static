'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { SalesChart } from '@/components/dash/SalesChart';
import { storeUrl, useSession } from '@/components/dash/session';
import {
  Notice,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  useAction,
  useApi,
} from '@/components/dash/ui';

type Summary = {
  last24Hours: { orders: number; revenue: number };
  last7Days: { orders: number; revenue: number };
  last30Days: { orders: number; revenue: number };
  daily: { day: string; revenue: number; orders: number }[];
  toShip: number;
  needsAttention: number;
  customers: number;
  cod: { toConfirm: number; toCollect: number; rtoRate: number | null };
  openReturns: number;
  lowStock: {
    productId: string;
    title: string;
    variant: string;
    stock: number;
  }[];
};

type Settings = {
  published: boolean;
  checklist: { business: boolean; payments: boolean };
};

type OrderRow = {
  id: string;
  number: number;
  status: string;
  customerName: string | null;
  email: string;
  total: number;
  createdAt: string;
};

export default function OverviewPage() {
  const session = useSession();
  if (!session.store) return <CreateStore />;
  return <Overview />;
}

/** In the demo, creating stores is off: the platform admin (no store of its own) goes to All stores. */
function NoStoreInDemo() {
  const { user } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (user.isPlatformAdmin) router.replace('/dashboard/platform');
  }, [user.isPlatformAdmin, router]);
  if (user.isPlatformAdmin) return null;
  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h1>No store yet</h1>
      <p className="muted">Creating new stores is turned off in the demo.</p>
    </div>
  );
}

function Overview() {
  const { store } = useSession();
  const summary = useApi<Summary>('/admin/summary');
  const settings = useApi<Settings>('/admin/settings');
  const recent = useApi<{ items: OrderRow[] }>('/admin/orders?limit=6');
  const products = useApi<{ total: number }>('/admin/products?limit=1');

  const s = summary.data;
  const days = last30Days(s?.daily ?? []);

  const header = (
    <PageHeader title={store!.name} description="Your store at a glance.">
      <a
        className="btn btn-secondary"
        href={storeUrl()}
        target="_blank"
        rel="noreferrer"
      >
        View store ↗
      </a>
    </PageHeader>
  );
  if (!s && !summary.error)
    return (
      <>
        {header}
        <PageSkeleton title={false} cards={3} />
      </>
    );

  return (
    <>
      {header}

      {settings.data && !settings.data.published && (
        <div className="card">
          <h2>Get ready to open</h2>
          <ul className="checklist">
            <li>
              {(products.data?.total ?? 0) > 0 ? '✅' : '⬜️'} Add a product
            </li>
            <li>
              {settings.data.checklist.business ? '✅' : '⬜️'} Add your business
              details and state (for GST)
            </li>
            <li>
              {settings.data.checklist.payments ? '✅' : '⬜️'} Connect Razorpay
            </li>
            <li>⬜️ Open your store</li>
          </ul>
          <Link href="/dashboard/settings" className="btn">
            Go to settings
          </Link>
        </div>
      )}

      <Notice error={summary.error} />
      <div className="stats">
        <Stat
          label="Sales, last 24 hours"
          value={s ? money(s.last24Hours.revenue) : '—'}
          sub={s ? orders(s.last24Hours.orders) : ''}
        />
        <Stat
          label="Sales, last 30 days"
          value={s ? money(s.last30Days.revenue) : '—'}
          sub={s ? orders(s.last30Days.orders) : ''}
        />
        <Stat
          label="To ship"
          value={s ? String(s.toShip) : '—'}
          href="/dashboard/orders?status=open"
        />
        <Stat
          label="Needs attention"
          value={s ? String(s.needsAttention) : '—'}
          href="/dashboard/orders?attention=1"
          warn={(s?.needsAttention ?? 0) > 0}
        />
      </div>
      {s &&
        (s.cod.toConfirm > 0 || s.cod.toCollect > 0 || s.openReturns > 0) && (
          <div className="stats">
            <Stat
              label="COD to confirm"
              value={String(s.cod.toConfirm)}
              href="/dashboard/orders?status=awaiting_confirmation"
              warn={s.cod.toConfirm > 0}
            />
            <Stat
              label="COD cash to collect"
              value={money(s.cod.toCollect)}
              sub="confirmed or shipped, not yet delivered"
            />
            <Stat
              label="COD returned to origin"
              value={
                s.cod.rtoRate === null
                  ? '—'
                  : `${Math.round(s.cod.rtoRate * 100)}%`
              }
              sub="of finished COD orders, last 90 days"
            />
            <Stat
              label="Open returns"
              value={String(s.openReturns)}
              href="/dashboard/returns"
              warn={s.openReturns > 0}
            />
          </div>
        )}

      <div className="card">
        <h2>Sales, last 30 days</h2>
        <SalesChart days={days} />
      </div>

      <div className="grid-2" style={{ gap: 18 }}>
        <div className="card card-flush">
          <div className="row" style={{ padding: '16px 20px 6px' }}>
            <h2 style={{ margin: 0, flex: 1 }}>Recent orders</h2>
            <Link href="/dashboard/orders" className="small">
              All orders
            </Link>
          </div>
          <table className="table">
            <thead className="sr-only">
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(recent.data?.items ?? []).map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/dashboard/orders/view/?id=${o.id}`}>
                      #{o.number}
                    </Link>
                    <div className="muted small">{dateTime(o.createdAt)}</div>
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="num">{money(o.total)}</td>
                </tr>
              ))}
              {recent.data?.items.length === 0 && (
                <tr>
                  <td className="empty">No orders yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2>Low stock</h2>
          {s && s.lowStock.length === 0 && (
            <p className="muted">Nothing is running low.</p>
          )}
          {s?.lowStock.map((l) => (
            <div
              key={`${l.productId}-${l.variant}`}
              className="row small"
              style={{ marginBottom: 6 }}
            >
              <Link
                href={`/dashboard/products/edit/?id=${l.productId}`}
                style={{ flex: 1 }}
              >
                {l.title}
                {l.variant !== 'Default' ? ` · ${l.variant}` : ''}
              </Link>
              <StatusBadge
                tone={l.stock === 0 ? 'danger' : 'warning'}
                label={l.stock === 0 ? 'Sold out' : `${l.stock} left`}
              />
            </div>
          ))}
          {s && (
            <p className="muted small" style={{ marginTop: 16 }}>
              {s.customers} customers
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function Stat({
  label,
  value,
  sub,
  href,
  warn,
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
  warn?: boolean;
}) {
  const body = (
    <div className="stat" style={warn ? { borderColor: '#f0b3ad' } : undefined}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="stat-link">
      {body}
    </Link>
  ) : (
    body
  );
}

const orders = (n: number) => `${n} order${n === 1 ? '' : 's'}`;

/** Fill in days with no sales so the chart has 30 bars. Days are IST (the API groups by Asia/Kolkata). */
function last30Days(daily: Summary['daily']) {
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const out: Summary['daily'] = [];
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
  for (let i = 29; i >= 0; i--) {
    const day = fmt.format(new Date(Date.now() - i * 86_400_000));
    out.push(byDay.get(day) ?? { day, revenue: 0, orders: 0 });
  }
  return out;
}

function CreateStore() {
  const { reload, stores, demo } = useSession();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const action = useAction();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      const created = await api<{ id: string }>('/auth/staff/stores', {
        body: { storeName: name, storeSlug: slug },
      });
      await api('/auth/staff/switch-store', { body: { storeId: created.id } });
      await reload();
    });
  }

  if (demo) return <NoStoreInDemo />;
  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h1>
        {stores.length === 0 ? 'Create your first store' : 'Create a store'}
      </h1>
      <form onSubmit={submit}>
        <label className="field">
          <span>Store name</span>
          <input
            className="input"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Store address</span>
          <input
            className="input"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
          />
          <small>Lowercase letters, digits and hyphens.</small>
        </label>
        <button className="btn" disabled={action.busy}>
          Create store
        </button>
      </form>
    </div>
  );
}
