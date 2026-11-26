'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorText } from '@/lib/api';

type DemoLogin = {
  label: string;
  email: string;
  password: string;
  to?: string;
};

/** `demoLogins` is set only in demo mode: one-click sign-in buttons. */
export function LoginForm({ demoLogins }: { demoLogins?: DemoLogin[] }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logIn(email: string, password: string, to = '/') {
    setBusy(true);
    setError(null);
    try {
      await api('/auth/staff/login', { body: { email, password } });
      router.replace(to);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    logIn(email, password);
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Log in</h1>
        <p className="muted">Manage your store.</p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        {demoLogins && (
          <div className="demo-logins">
            <h2 className="small">Try the demo in one click</h2>
            <div className="demo-login-grid">
              {demoLogins.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => logIn(d.email, d.password, d.to)}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="small muted">Or log in with an email and password:</p>
          </div>
        )}
        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <button className="btn btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        {!demoLogins && (
          <p className="small muted" style={{ marginBottom: 0 }}>
            New here? <Link href="/signup">Create your store</Link>
          </p>
        )}
      </form>
    </div>
  );
}
