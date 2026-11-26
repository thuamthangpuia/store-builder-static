import Link from 'next/link';
import { RichText } from '@/components/shop/RichText';
import { isRichTextEmpty } from '@/lib/rich-text';
import type { StoreLayout } from '@/lib/sections';
import type { StoreInfo } from '@/lib/types';
import { SafeLink } from './SafeLink';

/** How many categories the footer's Shop column lists. */
const FOOTER_CATEGORIES = 8;

/**
 * The shared footer: the layout's formatted text and the merchant's link
 * columns, then columns from the store itself (categories, published pages
 * if on, contact details) and the ways it takes payment.
 */
export function SiteFooter({
  store,
  layout,
}: {
  store: StoreInfo;
  layout: StoreLayout;
}) {
  const { text, columns, showPageLinks } = layout.footer.settings;
  const pages = showPageLinks ? store.pages : [];
  const cats = store.categories.slice(0, FOOTER_CATEGORIES);
  const payments = [
    ...(store.paymentProvider ? ['UPI', 'Cards', 'Net banking'] : []),
    ...(store.cod.enabled ? ['Cash on delivery'] : []),
  ];
  return (
    <footer className="shop-footer">
      <div className="wrap footer-grid">
        {!isRichTextEmpty(text) && (
          <div className="footer-about">
            <RichText doc={text} className="prose footer-text" />
          </div>
        )}
        {columns.map((col, i) => (
          <nav
            key={i}
            className="footer-col"
            aria-label={col.title || `Footer links ${i + 1}`}
          >
            {col.title && <h2 className="footer-heading">{col.title}</h2>}
            <ul>
              {col.links.map((l, j) => (
                <li key={j}>
                  <SafeLink href={l.href}>{l.label}</SafeLink>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        {cats.length > 0 && (
          <nav className="footer-col" aria-labelledby="footer-shop">
            <h2 className="footer-heading" id="footer-shop">
              Shop
            </h2>
            <ul>
              <li>
                <Link href="/store/products">All products</Link>
              </li>
              {cats.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/store/products?category=${encodeURIComponent(c.slug)}`}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <nav className="footer-col" aria-labelledby="footer-help">
          <h2 className="footer-heading" id="footer-help">
            Help
          </h2>
          <ul>
            {pages.map((p) => (
              <li key={p.slug}>
                <Link href={`/store/pages/${encodeURIComponent(p.slug)}`}>
                  {p.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/store/account">Your account and orders</Link>
            </li>
          </ul>
        </nav>
        {(store.supportEmail || store.supportPhone) && (
          <div className="footer-col">
            <h2 className="footer-heading">Contact</h2>
            <ul>
              {store.supportEmail && (
                <li>
                  <a href={`mailto:${store.supportEmail}`}>
                    {store.supportEmail}
                  </a>
                </li>
              )}
              {store.supportPhone && (
                <li>
                  <a href={`tel:${store.supportPhone.replace(/[^0-9+]/g, '')}`}>
                    {store.supportPhone}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="wrap footer-bottom">
        {/* The merchant's footer text usually carries their own line. */}
        <p>
          {isRichTextEmpty(text) &&
            `© ${new Date().getFullYear()} ${store.name}`}
        </p>
        {payments.length > 0 && (
          <div className="footer-pay">
            <span id="footer-pay">We accept</span>
            <ul aria-labelledby="footer-pay">
              {payments.map((p) => (
                <li key={p} className="pay-badge">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </footer>
  );
}
