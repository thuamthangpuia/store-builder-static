'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';

function toSlug(name: string) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function SignupForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    storeName: '',
    storeSlug: '',
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/staff/signup', { body: form });
      router.replace('/');
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const rootDomain =
    typeof window === 'undefined'
      ? 'localhost'
      : window.location.hostname.replace(/^app\./, '');

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Create your store</h1>
        <p className="muted">Free while we&apos;re in early access.</p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <label className="field">
          <span>Your name</span>
          <input
            className="input"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoComplete="name"
          />
        </label>
        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            autoComplete="email"
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            required
            minLength={10}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="new-password"
          />
          <small>At least 10 characters.</small>
        </label>
        <label className="field">
          <span>Store name</span>
          <input
            className="input"
            required
            value={form.storeName}
            onChange={(e) =>
              setForm({
                ...form,
                storeName: e.target.value,
                storeSlug: slugTouched
                  ? form.storeSlug
                  : toSlug(e.target.value),
              })
            }
          />
        </label>
        <label className="field">
          <span>Store address</span>
          <input
            className="input"
            required
            pattern="[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]"
            value={form.storeSlug}
            onChange={(e) => {
              setSlugTouched(true);
              setForm({ ...form, storeSlug: e.target.value.toLowerCase() });
            }}
          />
          <small>
            {form.storeSlug || 'your-store'}.{rootDomain}
          </small>
        </label>
        <button className="btn btn-block" disabled={busy}>
          {busy ? 'Creating…' : 'Create store'}
        </button>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Already have an account? <Link href="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
