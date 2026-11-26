'use client';

import { createContext, useContext } from 'react';

export type StaffStore = {
  id: string;
  name: string;
  slug: string;
  role: 'owner' | 'staff';
  hostname: string;
};

export type Me = {
  user: { id: string; name: string; email: string; isPlatformAdmin: boolean };
  stores: StaffStore[];
  currentStoreId: string | null;
  role: 'owner' | 'staff' | null;
};

export type Session = Me & {
  store: StaffStore | null;
  reload: () => Promise<void>;
  /** Demo mode (DEMO_MODE=true): creating stores is turned off. */
  demo: boolean;
};

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside the dashboard shell');
  return s;
}

/** The storefront URL for a store hostname, on the same scheme and port as the dashboard. */
export function storeUrl(hostname: string, path = '/'): string {
  if (typeof window === 'undefined') return `http://${hostname}${path}`;
  const port = window.location.port ? `:${window.location.port}` : '';
  return `${window.location.protocol}//${hostname}${port}${path}`;
}
