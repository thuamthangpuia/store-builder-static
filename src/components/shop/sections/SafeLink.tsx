import type { ReactNode } from 'react';
import Link from 'next/link';
import { shopPath } from '@/lib/demo';
import { isSafeHref, isSitePath } from '@/lib/rich-text';

/**
 * A merchant-entered link, re-checked before rendering: store paths use
 * next/link (under /store), http(s) opens in a new tab, mailto:/tel: as is. Anything else
 * (e.g. javascript:) renders nothing.
 */
export function SafeLink({
  href,
  className,
  current,
  children,
}: {
  href: unknown;
  className?: string;
  /** The page this link points at is the one shown (aria-current). */
  current?: boolean;
  children: ReactNode;
}) {
  if (!isSafeHref(href)) return null;
  if (isSitePath(href))
    return (
      <Link
        href={shopPath(href)}
        className={className}
        aria-current={current ? 'page' : undefined}
      >
        {children}
      </Link>
    );
  const external = /^https?:/i.test(href);
  return (
    <a
      href={href}
      className={className}
      {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
    >
      {children}
    </a>
  );
}

/** A section's button, if it has a label and a safe link. */
export function SectionButton({
  button,
}: {
  button: { label: string; href: string } | null | undefined;
}) {
  if (!button?.label) return null;
  return (
    <SafeLink href={button.href} className="btn section-btn">
      {button.label}
    </SafeLink>
  );
}
