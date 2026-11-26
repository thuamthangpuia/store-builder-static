'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/store/auth/password-reset/confirm', {
        body: { token, password },
      });
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 420, margin: '36px auto' }}>
      <h1 style={{ fontSize: 28 }}>Set a new password</h1>
      {done ? (
        <div className="alert alert-ok">
          Password set. <Link href="/account">Log in</Link>
        </div>
      ) : !token ? (
        <div className="alert alert-error">
          This link is incomplete. Request a new one from the account page.
        </div>
      ) : (
        <form onSubmit={submit}>
          {error && <div className="alert alert-error">{error}</div>}
          <label className="field">
            <span>New password</span>
            <input
              className="input"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <small>At least 8 characters.</small>
          </label>
          <button
            className="btn btn-block"
            disabled={busy}
            style={{ padding: 12 }}
          >
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </form>
      )}
    </div>
  );
}
