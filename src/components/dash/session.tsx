'use client';

import { createContext, useContext } from 'react';
import { shopPath, withBase } from '@/lib/demo';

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
  /** Always true here: creating stores is turned off in the demo. */
  demo: boolean;
};

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside the dashboard shell');
  return s;
}

/** A storefront page's URL, for links that open it in a new tab. */
export function storeUrl(path = '/'): string {
  return withBase(shopPath(path));
}
