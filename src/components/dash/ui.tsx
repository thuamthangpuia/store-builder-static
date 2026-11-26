'use client';

import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, errorText } from '@/lib/api';
import { STATUS_LABELS } from '@/lib/format';

/** Load an API resource; returns data, error and a reload function. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** What a status means: done (success), needs you (warning), went wrong (danger), in progress (info). */
const TONES: Record<string, Tone> = {
  paid: 'info',
  shipped: 'info',
  confirmed: 'info',
  approved: 'info',
  received: 'info',
  fulfilled: 'success',
  delivered: 'success',
  active: 'success',
  completed: 'success',
  pending_payment: 'warning',
  awaiting_confirmation: 'warning',
  requested: 'warning',
  draft: 'warning',
  partially_refunded: 'warning',
  rto: 'danger',
  refunded: 'danger',
  suspended: 'danger',
};

const TONE_CLASS: Record<Tone, string> = {
  success: 'badge-green',
  warning: 'badge-amber',
  danger: 'badge-red',
  info: 'badge-blue',
  neutral: '',
};

/**
 * One badge style for every status and flag: sentence case text (never
 * colour alone), the colour from the status or an explicit tone.
 */
export function StatusBadge({
  status = '',
  label,
  tone,
  title,
}: {
  status?: string;
  label?: string;
  tone?: Tone;
  title?: string;
}) {
  const text = label ?? STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
  return (
    <span
      className={`badge ${TONE_CLASS[tone ?? TONES[status] ?? 'neutral']}`}
      title={title}
    >
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
  );
}

/** A page that couldn't load (action results are toasts). */
export function Notice({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      {error}
    </div>
  );
}

/** Wraps an async action with busy / error / success state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const run = useCallback(
    async (fn: () => Promise<unknown>, success?: string) => {
      setBusy(true);
      try {
        await fn();
        if (success) toast(success, 'ok');
        return true;
      } catch (err) {
        toast(errorText(err), 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );

  return { busy, run };
}

/** Keep Tab inside a modal <dialog> (the browser would move on to its own toolbar). */
export function trapTab(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Tab') return;
  const items = e.currentTarget.querySelectorAll<HTMLElement>(
    'a[href], button:not(:disabled), input, select, textarea'
  );
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last?.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first?.focus();
  }
}

type ConfirmOptions = {
  title: string;
  body?: React.ReactNode;
  /** The button that goes ahead, e.g. "Refund ₹499". */
  confirm: string;
  cancel?: string;
  danger?: boolean;
};

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(
  async (o) => window.confirm(o.title)
);

/** `if (!(await confirm({ title, confirm: 'Delete', danger: true }))) return;` */
export function useConfirm() {
  return useContext(ConfirmContext);
}

/**
 * One confirm dialog for the dashboard (instead of window.confirm): a modal
 * <dialog> with Esc and Tab kept inside; focus starts on the safe button and
 * goes back to where it was.
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);

  const ask = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        opener.current = document.activeElement as HTMLElement | null;
        setOpts(o);
      }),
    []
  );

  useEffect(() => {
    if (!opts || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
    cancelButton.current?.focus();
  }, [opts]);

  function finish(ok: boolean) {
    const resolve = resolver.current;
    resolver.current = null;
    dialog.current?.close();
    opener.current?.focus();
    resolve?.(ok);
  }

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <dialog
        ref={dialog}
        className="confirm-dialog"
        aria-labelledby="confirm-title"
        aria-describedby={opts?.body ? 'confirm-body' : undefined}
        onKeyDown={trapTab}
        onClose={() => {
          if (resolver.current) finish(false);
          setOpts(null);
        }}
      >
        {opts && (
          <>
            <h2 id="confirm-title">{opts.title}</h2>
            {opts.body && <p id="confirm-body">{opts.body}</p>}
            <div className="confirm-actions">
              <button
                ref={cancelButton}
                type="button"
                className="btn btn-secondary"
                onClick={() => finish(false)}
              >
                {opts.cancel ?? 'Cancel'}
              </button>
              <button
                type="button"
                className={opts.danger ? 'btn btn-danger-fill' : 'btn'}
                onClick={() => finish(true)}
              >
                {opts.confirm}
              </button>
            </div>
          </>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

type Toast = { id: number; text: string; kind: 'ok' | 'error' };

const ToastContext = createContext<(text: string, kind: Toast['kind']) => void>(
  () => {}
);

/** Show a result: `ok` goes after a few seconds, an error stays until dismissed. */
export function useToast() {
  return useContext(ToastContext);
}

/**
 * The dashboard's toasts, in two live regions that are always there (so
 * screen readers announce what's added): status for results, alert for
 * errors. A new toast replaces an earlier error (it's out of date).
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const show = useCallback((text: string, kind: Toast['kind']) => {
    const id = ++next.current;
    setToasts((t) => [...t.filter((x) => x.kind === 'ok'), { id, text, kind }]);
    if (kind === 'ok')
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const dismiss = (id: number) =>
    setToasts((t) => t.filter((x) => x.id !== id));

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts">
        <div role="status">
          {toasts
            .filter((t) => t.kind === 'ok')
            .map((t) => (
              <div key={t.id} className="toast toast-ok">
                <span aria-hidden="true">✓</span> {t.text}
              </div>
            ))}
        </div>
        <div role="alert">
          {toasts
            .filter((t) => t.kind === 'error')
            .map((t) => (
              <div key={t.id} className="toast toast-error">
                <span>{t.text}</span>
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => dismiss(t.id)}
                >
                  ×
                </button>
              </div>
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function OwnerOnly({
  role,
  children,
}: {
  role: string | null;
  children: React.ReactNode;
}) {
  if (role === 'owner') return <>{children}</>;
  return (
    <div className="alert alert-info">
      Only the store owner can change these settings.
    </div>
  );
}

/** An empty list: what it means, and the next step (a button or link). */
export function EmptyState({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Stand-in while a page loads, roughly its shape, so content doesn't jump in. */
export function PageSkeleton({
  cards = 2,
  title = true,
}: {
  cards?: number;
  title?: boolean;
}) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {title && <div className="skeleton dash-skel-title" />}
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="card">
          <div className="skeleton skeleton-line short" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

/** Stand-in for a list table's rows while they load. */
export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="dash-skel-row">
          <div className="skeleton skeleton-line short" />
          <div className="skeleton skeleton-line" />
        </div>
      ))}
    </div>
  );
}

/** The top of every dashboard page: back link, title, badges, main actions and a line of description. */
export function PageHeader({
  title,
  description,
  back,
  badges,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  badges?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      {back && (
        <Link href={back.href} className="page-back">
          ← {back.label}
        </Link>
      )}
      <div className="page-head-row">
        <h1>{title}</h1>
        {badges}
        {children && <div className="page-actions">{children}</div>}
      </div>
      {description && <p className="page-desc">{description}</p>}
    </div>
  );
}
