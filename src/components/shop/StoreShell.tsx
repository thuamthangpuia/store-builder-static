'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { pristineGet } from '@/lib/backend/routes';
import { onColor } from '@/lib/contrast';
import type { StoreLayout } from '@/lib/sections';
import type { StoreInfo } from '@/lib/types';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { SiteFooter } from './sections/SiteFooter';
import { SiteHeader } from './sections/SiteHeader';

const StoreContext = createContext<StoreInfo | null>(null);

/** The store's bootstrap data (name, categories, pages, checkout settings). */
export function useStore(): StoreInfo {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore outside the storefront');
  return store;
}

/**
 * Every storefront page: the header and footer from the site layout, and the
 * site theme. The static HTML has the snapshot's; after hydration they come
 * from this browser's copy (e.g. categories the visitor edited).
 */
export function StoreShell({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState(() => pristineGet<StoreInfo>('/store'));
  const [layout, setLayout] = useState(() =>
    pristineGet<StoreLayout>('/store/layout/header')
  );

  useEffect(() => {
    api<StoreInfo>('/store').then(setStore);
    api<StoreLayout>('/store/layout/header').then(setLayout);
  }, []);

  const t = layout.theme;
  const style = {
    '--primary': t.colors.primary,
    '--on-primary': onColor(t.colors.primary),
    '--bg': t.colors.background,
    '--surface': t.colors.surface,
    '--text': t.colors.text,
    '--muted': t.colors.muted,
  } as React.CSSProperties;

  return (
    <StoreContext.Provider value={store}>
      <div className={`shop font-${t.font} radius-${t.radius}`} style={style}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <DemoBanner />
        {!store.published ? (
          <div
            className="announce"
            style={{ background: '#8a5a00', color: '#fff' }}
          >
            This store isn&apos;t open yet, so checkout is turned off.
          </div>
        ) : (
          t.announcement && <div className="announce">{t.announcement}</div>
        )}
        <SiteHeader storeName={store.name} layout={layout} />
        <main className="shop-main" id="main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter store={store} layout={layout} />
      </div>
    </StoreContext.Provider>
  );
}
