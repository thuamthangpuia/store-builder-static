import Form from 'next/form';
import Link from 'next/link';
import { CartBadge } from '@/components/shop/CartBadge';
import { MenuDrawer, ShopNav } from '@/components/shop/ShopNav';
import { imageAt } from '@/lib/images';
import { isSafeImageSrc } from '@/lib/rich-text';
import type { SectionLink, StoreLayout } from '@/lib/sections';

/**
 * The shared header from the layout's header section: the merchant's links,
 * then (if on) "All" and the first categories, a search box (if on), account
 * and cart. On phones the menu and Account move into a drawer.
 */
export function SiteHeader({
  storeName,
  layout,
}: {
  storeName: string;
  layout: StoreLayout;
}) {
  const { id, settings } = layout.header;
  const cats = settings.autoCategories
    ? (layout.data.categories[id] ?? [])
    : [];
  const logo = isSafeImageSrc(layout.theme.logoUrl)
    ? layout.theme.logoUrl
    : null;
  const links: SectionLink[] = [
    ...settings.links,
    ...(settings.autoCategories
      ? [
          { label: 'All', href: '/products' },
          ...cats.map((c) => ({
            label: c.name,
            href: `/products?category=${encodeURIComponent(c.slug)}`,
          })),
        ]
      : []),
  ];
  return (
    <header className="shop-header">
      <div className="wrap">
        <Link href="/store" className="shop-logo">
          {logo ? <img src={imageAt(logo, 480)} alt="" height={32} /> : null}
          <span>{storeName}</span>
        </Link>
        {links.length > 0 ? (
          <ShopNav links={links} />
        ) : (
          <span className="spacer" />
        )}
        {settings.showSearch && (
          <Form className="shop-search" role="search" action="/store/products">
            <label htmlFor="shop-search" className="sr-only">
              Search products
            </label>
            <input
              id="shop-search"
              className="input"
              type="search"
              name="q"
              placeholder="Search products"
              maxLength={100}
            />
          </Form>
        )}
        <div className="shop-actions">
          <Link href="/store/account" className="account-link">
            Account
          </Link>
          <CartBadge />
          <MenuDrawer links={links} />
        </div>
      </div>
    </header>
  );
}
