/*
 * Formatted text as the API stores it: a Tiptap/ProseMirror JSON document.
 * The API (apps/api/src/lib/rich-text.ts) is the authority on what a document
 * may contain and refuses anything else. The URL rules are repeated here so
 * the storefront re-checks them when rendering and the editor can check a
 * link before sending it; keep the two in step.
 */

export type RichTextMark =
  | { type: 'bold' }
  | { type: 'italic' }
  | { type: 'link'; attrs: { href: string } };

export type RichTextNode = {
  type: string;
  text?: string;
  marks?: RichTextMark[];
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
};

export type RichTextDoc = { type: 'doc'; content: RichTextNode[] };

const MAX_URL_LENGTH = 2000;
const UNSAFE_URL_CHARS = /[\u0000-\u0020\u007f-\u009f\\]/;

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname !== ''
    );
  } catch {
    return false;
  }
}

/** A path on the store itself: "/x", never "//host". */
export function isSitePath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//');
}

/** Link targets: http(s), mailto:, tel:, or a path on the store. */
export function isSafeHref(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  if (UNSAFE_URL_CHARS.test(value)) return false;
  if (isSitePath(value)) return true;
  if (/^mailto:[^/]/i.test(value)) return true;
  if (/^tel:\+?[0-9()\-.]+$/i.test(value)) return true;
  return isHttpUrl(value);
}

/**
 * Image sources: http(s) or a path on the store (e.g. /api/media/...). In
 * this static demo also a photo the visitor picked, kept as a data: URL.
 */
export function isSafeImageSrc(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value))
    return true;
  if (value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  if (UNSAFE_URL_CHARS.test(value)) return false;
  return isSitePath(value) || isHttpUrl(value);
}

/**
 * Plain text (pages and text blocks saved before formatted text) as a
 * document: blank lines separate paragraphs, single line breaks become hard
 * breaks. Same rules as the API's textToRichText.
 */
export function textToRichText(text: string): RichTextDoc {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '');
  return {
    type: 'doc',
    content: paragraphs.map((p) => {
      const nodes: RichTextNode[] = [];
      p.split('\n').forEach((line, i) => {
        if (i > 0) nodes.push({ type: 'hardBreak' });
        if (line !== '') nodes.push({ type: 'text', text: line });
      });
      return { type: 'paragraph', content: nodes };
    }),
  };
}

/** True when a document has no text, images or dividers. */
export function isRichTextEmpty(doc: RichTextDoc | null | undefined): boolean {
  const walk = (nodes: RichTextNode[] | undefined): boolean =>
    (nodes ?? []).every(
      (n) =>
        n.type !== 'image' &&
        n.type !== 'horizontalRule' &&
        !(n.type === 'text' && n.text?.trim()) &&
        walk(n.content)
    );
  return !doc || walk(doc.content);
}
