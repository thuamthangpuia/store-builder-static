import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLayout, getStore } from '@/lib/api-server';
import { onColor } from '@/lib/contrast';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { PreviewBar, PreviewEnded } from '@/components/shop/PreviewBar';
import { PreviewBridge } from '@/components/shop/PreviewBridge';
import { SiteFooter } from '@/components/shop/sections/SiteFooter';
import { SiteHeader } from '@/components/shop/sections/SiteHeader';

type Props = { children: React.ReactNode; params: Promise<{ host: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { host } = await params;
  const store = await getStore(decodeURIComponent(host));
  return {
    title: store
      ? { default: store.name, template: `%s · ${store.name}` }
      : 'Store not found',
  };
}

/**
 * Every storefront page: the header and footer from the site layout, and the
 * site theme (colours, font, corners, logo, announcement). The header
 * template's layout carries all of that; in preview mode it is the draft, so
 * the preview shows draft colours too.
 */
export default async function StoreLayout({ children, params }: Props) {
  const host = decodeURIComponent((await params).host);
  const [store, layout] = await Promise.all([
    getStore(host),
    getLayout(host, 'header'),
  ]);

  // Unknown or suspended store: the root not-found page, with a real 404.
  if (!store || !layout) notFound();

  const t = layout.theme;
  const style = {
    '--primary': t.colors.primary,
    '--on-primary': onColor(t.colors.primary),
    '--bg': t.colors.background,
    '--surface': t.colors.surface,
    '--text': t.colors.text,
    '--muted': t.colors.muted,
  } as React.CSSProperties;

  const classes = [
    'shop',
    `font-${t.font}`,
    `radius-${t.radius}`,
    layout.preview ? 'is-preview' : '',
  ];
  return (
    <div className={classes.filter(Boolean).join(' ')} style={style}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <DemoBanner />
      {layout.previewRefused && <PreviewEnded />}
      {!store.published && (
        <div
          className="announce"
          style={{ background: '#8a5a00', color: '#fff' }}
        >
          This store isn&apos;t open yet, so checkout is turned off.
        </div>
      )}
      {(store.published || layout.preview) && t.announcement && (
        <div className="announce">{t.announcement}</div>
      )}
      <SiteHeader storeName={store.name} layout={layout} />
      <main className="shop-main" id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter store={store} layout={layout} />
      {layout.preview && <PreviewBar />}
      {layout.preview && (
        <PreviewBridge
          dashboardHost={process.env.DASHBOARD_HOST ?? 'app.localhost'}
        />
      )}
    </div>
  );
}
