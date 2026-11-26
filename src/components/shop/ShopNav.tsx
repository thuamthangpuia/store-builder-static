'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useId, useRef } from 'react';
import type { SectionLink } from '@/lib/sections';
import { SafeLink } from './sections/SafeLink';

/**
 * Is `href` the page shown? Same path and the same category filter, so
 * "All" (/products) and "/products?category=x" are told apart. The path is
 * the one in the address bar, without the /store prefix.
 */
function useIsCurrent() {
  const pathname = usePathname().replace(/^\/store|\/$/g, '') || '/';
  const category = useSearchParams().get('category') ?? '';
  return (href: string) => {
    if (!href.startsWith('/') || href.startsWith('//')) return false;
    const url = new URL(href, 'http://store.invalid');
    return (
      url.pathname === pathname &&
      (url.searchParams.get('category') ?? '') === category
    );
  };
}

function CurrentLinks({ links }: { links: SectionLink[] }) {
  const isCurrent = useIsCurrent();
  return links.map((l, i) => (
    <SafeLink key={i} href={l.href} current={isCurrent(l.href)}>
      {l.label}
    </SafeLink>
  ));
}

/** The static HTML has the links unmarked; the current one is marked in the browser. */
function NavLinks({ links }: { links: SectionLink[] }) {
  return (
    <Suspense
      fallback={links.map((l, i) => (
        <SafeLink key={i} href={l.href}>
          {l.label}
        </SafeLink>
      ))}
    >
      <CurrentLinks links={links} />
    </Suspense>
  );
}

/** The inline menu (wider screens; hidden on phones by CSS). */
export function ShopNav({ links }: { links: SectionLink[] }) {
  return (
    <nav className="shop-nav" aria-label="Main">
      <NavLinks links={links} />
    </nav>
  );
}

/**
 * Phones: a Menu button opening a drawer with the menu and Account. A modal
 * <dialog> gives the focus trap, Esc, and focus back on the button; a click
 * on the backdrop or a link closes it, and CSS locks the page scroll.
 */
export function MenuDrawer({ links }: { links: SectionLink[] }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const onAccount = usePathname().replace(/\/$/, '') === '/store/account';

  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-btn"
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
        className="shop-drawer"
        aria-labelledby={`${id}-title`}
        onClose={() => button.current?.focus()}
        onKeyDown={(e) => {
          // Keep Tab inside the drawer (the browser would otherwise move on
          // to its own toolbar after the last link).
          if (e.key !== 'Tab') return;
          const items =
            e.currentTarget.querySelectorAll<HTMLElement>('a, button');
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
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
          {links.length > 0 && (
            <nav className="drawer-nav" aria-label="Main">
              <NavLinks links={links} />
            </nav>
          )}
          <div className="drawer-nav drawer-account">
            <Link
              href="/store/account"
              aria-current={onAccount ? 'page' : undefined}
            >
              Account
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
