'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';

/** The demo's one login: the Kadam Footwear owner, in one click. */
export function LoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logIn() {
    setBusy(true);
    setError(null);
    try {
      await api('/auth/staff/login', { body: {} });
      router.replace('/dashboard');
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Log in</h1>
        <p className="muted">
          Manage Kadam Footwear as its owner. No password: this demo has one
          account and keeps everything in your browser.
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <button
          type="button"
          className="btn btn-block"
          disabled={busy}
          onClick={logIn}
        >
          {busy ? 'Logging in…' : 'Log in as the store owner'}
        </button>
      </div>
    </div>
  );
}
