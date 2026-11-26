import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import { shopPath } from '@/lib/demo';
import { responsiveImage } from '@/lib/images';
import {
  isSafeHref,
  isSafeImageSrc,
  isSitePath,
  type RichTextDoc,
  type RichTextMark,
  type RichTextNode,
} from '@/lib/rich-text';

/*
 * Renders a formatted-text document as React elements: no HTML strings, no
 * dangerouslySetInnerHTML. Only the node types and marks the API allows are
 * drawn; anything else is skipped, and link and image URLs are checked again
 * here in case stored data predates (or slipped past) the API's checks.
 */

const MAX_DEPTH = 16;

function withMark(mark: RichTextMark, children: ReactNode, key: number) {
  switch (mark.type) {
    case 'bold':
      return <strong key={key}>{children}</strong>;
    case 'italic':
      return <em key={key}>{children}</em>;
    case 'link': {
      const href = mark.attrs?.href;
      if (!isSafeHref(href)) return children;
      if (isSitePath(href))
        return (
          <Link key={key} href={shopPath(href)}>
            {children}
          </Link>
        );
      const external = /^https?:/i.test(href);
      return (
        <a
          key={key}
          href={href}
          {...(external && {
            target: '_blank',
            rel: 'noopener noreferrer',
          })}
        >
          {children}
        </a>
      );
    }
    default:
      return children;
  }
}

function renderText(node: RichTextNode, key: number): ReactNode {
  if (typeof node.text !== 'string') return null;
  const marks = Array.isArray(node.marks) ? node.marks : [];
  // Links outermost, then bold, then italic.
  const order = { link: 0, bold: 1, italic: 2 } as Record<string, number>;
  const sorted = [...marks]
    .filter((m) => m && m.type in order)
    .sort((a, b) => order[b.type]! - order[a.type]!);
  let out: ReactNode = node.text;
  sorted.forEach((m, i) => {
    out = withMark(m, out, i);
  });
  return <Fragment key={key}>{out}</Fragment>;
}

function renderNodes(
  nodes: RichTextNode[] | undefined,
  depth: number
): ReactNode[] {
  if (!Array.isArray(nodes) || depth > MAX_DEPTH) return [];
  return nodes.map((n, i) => renderNode(n, i, depth));
}

function renderNode(node: RichTextNode, key: number, depth: number): ReactNode {
  if (!node || typeof node !== 'object') return null;
  const children = () => renderNodes(node.content, depth + 1);
  switch (node.type) {
    case 'text':
      return renderText(node, key);
    case 'hardBreak':
      return <br key={key} />;
    case 'paragraph':
      return <p key={key}>{children()}</p>;
    case 'heading':
      return node.attrs?.level === 3 ? (
        <h3 key={key}>{children()}</h3>
      ) : (
        <h2 key={key}>{children()}</h2>
      );
    case 'bulletList':
      return <ul key={key}>{children()}</ul>;
    case 'orderedList': {
      const start = node.attrs?.start;
      return (
        <ol
          key={key}
          start={
            typeof start === 'number' && Number.isInteger(start)
              ? start
              : undefined
          }
        >
          {children()}
        </ol>
      );
    }
    case 'listItem':
      return <li key={key}>{children()}</li>;
    case 'horizontalRule':
      return <hr key={key} />;
    case 'image': {
      const src = node.attrs?.src;
      if (!isSafeImageSrc(src)) return null;
      const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : '';
      const title =
        typeof node.attrs?.title === 'string' ? node.attrs.title : undefined;
      // The pixel size (stored on upload) reserves the space before it loads.
      const size = (v: unknown) =>
        typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : undefined;
      return (
        <img
          key={key}
          {...responsiveImage(src, '(max-width: 760px) 100vw, 720px')}
          width={size(node.attrs?.width)}
          height={size(node.attrs?.height)}
          alt={alt}
          title={title}
          loading="lazy"
        />
      );
    }
    default:
      return null;
  }
}

export function RichText({
  doc,
  className = 'prose',
}: {
  doc: RichTextDoc | null | undefined;
  className?: string;
}) {
  if (!doc || doc.type !== 'doc') return null;
  return <div className={className}>{renderNodes(doc.content, 0)}</div>;
}
