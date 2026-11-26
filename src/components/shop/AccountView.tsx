'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, errorText } from '@/lib/api';
import { date, money, STATUS_LABELS } from '@/lib/format';
import type { Customer } from '@/lib/types';

type OrderRow = {
  id: string;
  number: number;
  status: string;
  total: number;
  createdAt: string;
};
type Mode = 'login' | 'signup' | 'forgot';
type DemoLogin = { label: string; email: string; password: string };

/** `demoShopper` is set only in demo mode: a one-click sign-in button. */
export function AccountView({ demoShopper }: { demoShopper?: DemoLogin }) {
  const [customer, setCustomer] = useState<Customer | null | undefined>(
    undefined
  );
  const [orders, setOrders] = useState<OrderRow[]>([]);

  const load = useCallback(async () => {
    try {
      const { customer } = await api<{ customer: Customer }>('/store/auth/me');
      setCustomer(customer);
      const list = await api<{ items: OrderRow[] }>('/store/account/orders');
      setOrders(list.items);
    } catch {
      setCustomer(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function logout() {
    await api('/store/auth/logout', { method: 'POST' }).catch(() => {});
    setCustomer(null);
    setOrders([]);
  }

  if (customer === undefined)
    return <p className="muted page-title">Loading…</p>;
  if (customer === null)
    return <AuthForms onSignedIn={load} demoShopper={demoShopper} />;

  return (
    <>
      <div className="row" style={{ marginTop: 36, marginBottom: 22 }}>
        <h1 style={{ margin: 0, flex: 1, fontSize: 30 }}>
          Hi {customer.name ?? customer.email}
        </h1>
        <button className="btn btn-secondary" onClick={logout}>
          Log out
        </button>
      </div>
      <div className="panel">
        <h2>Your orders</h2>
        {orders.length === 0 ? (
          <p className="muted">
            No orders yet. <Link href="/products">Start shopping</Link>
          </p>
        ) : (
          orders.map((o) => (
            <Link
              key={o.id}
              href={`/orders/${o.id}`}
              className="row"
              style={{
                padding: '12px 0',
                borderBottom: '1px solid var(--line)',
                textDecoration: 'none',
              }}
            >
              <span style={{ fontWeight: 600, minWidth: 70 }}>#{o.number}</span>
              <span className="muted small" style={{ flex: 1 }}>
                {date(o.createdAt)}
              </span>
              <span className="tag">{STATUS_LABELS[o.status] ?? o.status}</span>
              <span
                className="price"
                style={{ minWidth: 90, textAlign: 'right' }}
              >
                {money(o.total)}
              </span>
            </Link>
          ))
        )}
      </div>
    </>
  );
}

function AuthForms({
  onSignedIn,
  demoShopper,
}: {
  onSignedIn: () => void;
  demoShopper?: DemoLogin;
}) {
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function demoLogin(d: DemoLogin) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api('/store/auth/login', {
        body: { email: d.email, password: d.password },
      });
      onSignedIn();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'forgot') {
        const r = await api<{ message: string }>(
          '/store/auth/password-reset/request',
          { body: { email: form.email } }
        );
        setNotice(r.message);
      } else if (mode === 'login') {
        await api('/store/auth/login', {
          body: { email: form.email, password: form.password },
        });
        onSignedIn();
      } else {
        await api('/store/auth/signup', { body: form });
        onSignedIn();
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'guest_exists') {
        setMode('forgot');
        setNotice(err.message);
      } else {
        setError(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 420, margin: '36px auto' }}>
      <h1 style={{ fontSize: 28 }}>
        {mode === 'login'
          ? 'Log in'
          : mode === 'signup'
            ? 'Create an account'
            : 'Reset your password'}
      </h1>
      <p className="muted">
        {mode === 'forgot'
          ? "We'll email you a link to set a new password."
          : 'An account lets you see past orders and downloads. You can also check out as a guest.'}
      </p>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      )}
      {demoShopper && mode === 'login' && (
        <div className="demo-logins">
          <button
            type="button"
            className="btn btn-block"
            style={{ padding: 12 }}
            disabled={busy}
            onClick={() => demoLogin(demoShopper)}
          >
            {demoShopper.label}
          </button>
          <p className="small muted">Or log in with an email and password:</p>
        </div>
      )}
      <form onSubmit={submit}>
        {mode === 'signup' && (
          <label className="field">
            <span>Name</span>
            <input
              className="input"
              required
              value={form.name}
              onChange={set('name')}
              autoComplete="name"
            />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            required
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
          />
        </label>
        {mode !== 'forgot' && (
          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              required
              minLength={mode === 'signup' ? 8 : undefined}
              value={form.password}
              onChange={set('password')}
              autoComplete={
                mode === 'signup' ? 'new-password' : 'current-password'
              }
            />
          </label>
        )}
        <button
          className="btn btn-block"
          disabled={busy}
          style={{ padding: 12 }}
        >
          {busy
            ? 'Please wait…'
            : mode === 'login'
              ? 'Log in'
              : mode === 'signup'
                ? 'Create account'
                : 'Send link'}
        </button>
      </form>
      <div
        className="row small"
        style={{ marginTop: 16, justifyContent: 'space-between' }}
      >
        {mode !== 'login' && (
          <button
            className="btn btn-secondary btn-small"
            onClick={() => setMode('login')}
          >
            I have an account
          </button>
        )}
        {mode !== 'signup' && (
          <button
            className="btn btn-secondary btn-small"
            onClick={() => setMode('signup')}
          >
            Create an account
          </button>
        )}
        {mode === 'login' && (
          <button
            className="btn btn-secondary btn-small"
            onClick={() => setMode('forgot')}
          >
            Forgot password
          </button>
        )}
      </div>
    </div>
  );
}
