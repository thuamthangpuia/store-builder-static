'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { api, ApiError, errorText } from '@/lib/api';
import { SessionContext, storeUrl, type Me, type Session } from './session';
import { ConfirmProvider, PageSkeleton, ToastProvider, trapTab } from './ui';

const NAV = [
  { href: '/', label: 'Overview' },
  { href: '/orders', label: 'Orders' },
  { href: '/returns', label: 'Returns' },
  { href: '/products', label: 'Products' },
  { href: '/categories', label: 'Categories' },
  { href: '/pages', label: 'Pages' },
  { href: '/site', label: 'Site editor' },
  { href: '/settings', label: 'Settings' },
];

export function DashShell({
  children,
  demo,
}: {
  children: React.ReactNode;
  demo: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname().replace(/^\/d(?=\/|$)/, '') || '/';
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setMe(await api<Me>('/auth/staff/me'));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401)
        router.replace('/login');
      else setError(errorText(err));
    }
  }, [router]);

  useEffect(() => {
    reload();
  }, [reload]);

  const session = useMemo<Session | null>(
    () =>
      me
        ? {
            ...me,
            store: me.stores.find((s) => s.id === me.currentStoreId) ?? null,
            reload,
            demo,
          }
        : null,
    [me, reload, demo]
  );

  async function switchStore(storeId: string) {
    await api('/auth/staff/switch-store', { body: { storeId } });
    await reload();
    router.push('/');
    router.refresh();
  }

  async function logout() {
    await api('/auth/staff/logout', { method: 'POST' }).catch(() => {});
    router.replace('/login');
  }

  if (error)
    return (
      <div className="dash-main">
        <div className="alert alert-error">{error}</div>
      </div>
    );
  // The shell's frame while the session loads, so nothing moves when it arrives.
  if (!session)
    return (
      <div className="dash-shell">
        <div className="dash-topbar">
          <div className="dash-brand">Store Builder</div>
        </div>
        <div className="dash-nav">
          <div className="dash-brand">Store Builder</div>
        </div>
        <main className="dash-main" id="main" tabIndex={-1}>
          <PageSkeleton />
        </main>
      </div>
    );

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const links = (
    <>
      {session.store &&
        NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={isActive(n.href) ? 'active' : ''}
            aria-current={isActive(n.href) ? 'page' : undefined}
          >
            {n.label}
          </Link>
        ))}
      {session.store && (
        <a
          href={storeUrl(session.store.hostname)}
          target="_blank"
          rel="noreferrer"
        >
          View store ↗
        </a>
      )}
      {session.user.isPlatformAdmin && (
        <Link
          href="/platform"
          className={isActive('/platform') ? 'active' : ''}
          aria-current={isActive('/platform') ? 'page' : undefined}
        >
          Platform admin
        </Link>
      )}
      <div className="nav-foot">
        <div className="nav-email">{session.user.email}</div>
        {session.store && <div>Role: {session.role}</div>}
        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </>
  );

  return (
    <SessionContext.Provider value={session}>
      <ToastProvider>
        <ConfirmProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <div className="dash-shell">
            <header className="dash-topbar">
              {session.stores.length > 0 ? (
                <StoreSwitch session={session} onSwitch={switchStore} />
              ) : (
                <div className="dash-brand">Store Builder</div>
              )}
              <NavDrawer>{links}</NavDrawer>
            </header>
            <nav className="dash-nav" aria-label="Dashboard">
              <div className="dash-brand">Store Builder</div>
              {session.stores.length > 0 && (
                <StoreSwitch session={session} onSwitch={switchStore} />
              )}
              {links}
            </nav>
            <main className="dash-main" id="main" tabIndex={-1}>
              {children}
            </main>
          </div>
        </ConfirmProvider>
      </ToastProvider>
    </SessionContext.Provider>
  );
}

function StoreSwitch({
  session,
  onSwitch,
}: {
  session: Session;
  onSwitch: (storeId: string) => void;
}) {
  const id = useId();
  return (
    <div className="dash-store">
      <label className="sr-only" htmlFor={id}>
        Store
      </label>
      <select
        id={id}
        value={session.currentStoreId ?? ''}
        onChange={(e) => onSwitch(e.target.value)}
      >
        {session.stores.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Phones: a Menu button opening the nav in a drawer (as the storefront's
 * MenuDrawer). A modal <dialog> gives Esc and focus back on the button; Tab
 * is kept inside; a click on the backdrop or a link closes it.
 */
function NavDrawer({ children }: { children: React.ReactNode }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="dash-menu-btn"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => dialog.current?.showModal()}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M3 5h14M3 10h14M3 15h14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        Menu
      </button>
      <dialog
        ref={dialog}
        id={id}
        className="shop-drawer dash-drawer"
        aria-labelledby={`${id}-title`}
        onClose={() => button.current?.focus()}
        onKeyDown={trapTab}
        onClick={(e) => {
          const target = e.target as Element;
          if (target === e.currentTarget || target.closest('a'))
            dialog.current?.close();
        }}
      >
        <div className="drawer-body">
          <div className="drawer-head">
            <h2 id={`${id}-title`}>Menu</h2>
            <button
              type="button"
              className="drawer-close"
              aria-label="Close menu"
              onClick={() => dialog.current?.close()}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <nav className="drawer-nav" aria-label="Dashboard">
            {children}
          </nav>
        </div>
      </dialog>
    </>
  );
}
