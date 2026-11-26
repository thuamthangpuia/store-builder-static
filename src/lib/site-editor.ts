import { isSafeHref, isSafeImageSrc, type RichTextDoc } from './rich-text';
import type {
  Section,
  SectionLink,
  SectionOf,
  SectionType,
  Template,
} from './sections';
import type { SiteTheme } from './types';

/*
 * The dashboard site editor's model: which sections each template may hold,
 * what a new section starts with, and the checks the editor runs before
 * saving a draft. The API (apps/api/src/lib/sections.ts) is the authority
 * and checks everything again; keep the two in step.
 */

export const MAX_SECTIONS = 25;

export type EditorTarget = Template | 'theme';

export const TARGETS: { key: EditorTarget; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'product', label: 'Product page' },
  { key: 'list', label: 'Products list' },
  { key: 'page', label: 'Content pages' },
  { key: 'header', label: 'Header' },
  { key: 'footer', label: 'Footer' },
  { key: 'theme', label: 'Theme' },
];

export const CONTENT_SECTION_TYPES = [
  'hero',
  'rich_text',
  'image_with_text',
  'product_grid',
  'category_list',
  'faq',
  'testimonials',
] as const satisfies readonly SectionType[];

/** Which section types each template may hold. */
export const TEMPLATE_SECTION_TYPES: Record<Template, readonly SectionType[]> =
  {
    home: CONTENT_SECTION_TYPES,
    product: [...CONTENT_SECTION_TYPES, 'product_details'],
    list: [...CONTENT_SECTION_TYPES, 'product_listing'],
    page: [...CONTENT_SECTION_TYPES, 'page_content'],
    header: ['header'],
    footer: ['footer'],
  };

/** Section types a template must hold exactly once (can't be removed). */
export const REQUIRED_SECTION: Partial<Record<Template, SectionType>> = {
  product: 'product_details',
  list: 'product_listing',
  page: 'page_content',
  header: 'header',
  footer: 'footer',
};

export const SECTION_INFO: Record<
  SectionType,
  { label: string; description: string }
> = {
  hero: {
    label: 'Hero banner',
    description: 'A big heading with text, a button and a background image.',
  },
  rich_text: {
    label: 'Rich text',
    description: 'Formatted text: headings, lists, links and images.',
  },
  image_with_text: {
    label: 'Image with text',
    description: 'A picture beside formatted text, with an optional button.',
  },
  product_grid: {
    label: 'Product grid',
    description: 'Featured, newest or one category’s products.',
  },
  category_list: {
    label: 'Category list',
    description: 'Tiles linking to your categories.',
  },
  faq: {
    label: 'FAQ',
    description: 'Questions and answers that open on click.',
  },
  testimonials: {
    label: 'Testimonials',
    description: 'Quotes from customers, with an optional photo.',
  },
  product_details: {
    label: 'Product details',
    description:
      'The product’s photos, price, options and Add to cart. Every product page needs it.',
  },
  product_listing: {
    label: 'Product listing',
    description:
      'The filterable list of products. Every products page needs it.',
  },
  page_content: {
    label: 'Page content',
    description:
      'The page’s own title and text, edited under Pages. Every content page needs it.',
  },
  header: { label: 'Header', description: 'Logo, menu and search.' },
  footer: { label: 'Footer', description: 'Footer text and link columns.' },
};

export const TEMPLATE_HELP: Record<EditorTarget, string> = {
  home: 'Your store’s front page.',
  product:
    'Used for every product. The preview shows your first active product.',
  list: 'The all-products and category pages.',
  page: 'Used for every content page (About, Shipping, …). The preview shows your first published page.',
  header: 'Shown at the top of every page.',
  footer: 'Shown at the bottom of every page.',
  theme:
    'Colours, font, corners, logo and the announcement bar, for the whole store.',
};

// ------------------------------------------------------------ ids and keys

/** A random section id the API accepts (12 url-safe characters). */
export function newSectionId(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * List items (FAQ entries, links, footer columns) carry a `_k` key in the
 * editor only, so React keeps each row's inputs and editors with it when the
 * list is reordered. `withKeys` adds them when sections are loaded and
 * `withoutKeys` strips them before anything is sent to the API.
 */
let keySeq = 0;
export const newKey = () => `k${++keySeq}`;

export type Keyed<T> = T & { _k?: string };

export function keyOf(item: object, fallback: number): string {
  return (item as { _k?: string })._k ?? `i${fallback}`;
}

function addKeys(value: unknown, listItem: boolean): unknown {
  if (Array.isArray(value)) return value.map((v) => addKeys(v, true));
  // Rich-text documents and nodes (they have a type) are left alone.
  if (value && typeof value === 'object' && !('type' in value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = addKeys(v, false);
    if (listItem && !('_k' in out)) out._k = newKey();
    return out;
  }
  return value;
}

/** Give every list item in a section's settings a `_k` key. */
export function withKeys<T extends Section>(section: T): T {
  return { ...section, settings: addKeys(section.settings, false) } as T;
}

export function withoutKeys<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (k, v: unknown) => (k === '_k' ? undefined : v))
  ) as T;
}

/** A copy of a section with a new id and new list keys (Duplicate). */
export function copySection(section: Section): Section {
  return { ...withKeys(withoutKeys(section)), id: newSectionId() };
}

// ------------------------------------------------------------ defaults

const emptyDoc = (): RichTextDoc => ({ type: 'doc', content: [] });
const textDoc = (text: string): RichTextDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** A new section with sensible starting settings (as the API's defaults). */
export function newSection(type: SectionType): Section {
  const settings: { [T in SectionType]: SectionOf<T>['settings'] } = {
    hero: {
      heading: 'Your headline',
      text: textDoc('Tell shoppers what makes your store special.'),
      button: { label: 'Shop now', href: '/products' },
      imageUrl: null,
      align: 'left',
    },
    rich_text: {
      heading: 'About us',
      content: textDoc('Write about your store, your products or your story.'),
    },
    image_with_text: {
      imageUrl: null,
      imageAlt: '',
      content: textDoc('Add a short story to go with your picture.'),
      button: null,
      imagePosition: 'left',
    },
    product_grid: { title: 'Products', source: 'newest', limit: 8 },
    category_list: { title: 'Shop by category', categoryIds: [] },
    faq: {
      title: 'Questions',
      items: [
        {
          question: 'How long does delivery take?',
          answer: textDoc('Most orders arrive in 3–7 days.'),
        },
      ],
    },
    testimonials: { title: 'What customers say', items: [] },
    product_details: {},
    product_listing: {},
    page_content: {},
    header: { links: [], autoCategories: true, showSearch: false },
    footer: { text: emptyDoc(), columns: [], showPageLinks: true },
  };
  return withKeys({
    id: newSectionId(),
    type,
    settings: settings[type],
  } as Section);
}

// ------------------------------------------------------------ checks

export const LINK_RULE =
  'Use a web address (https://…), a page on your store (/…), mailto: or tel:';
export const IMAGE_RULE = 'Images must start with https://, http:// or /';

/**
 * Field errors are keyed "<sectionId>/<settings path>" (e.g.
 * "x1y2/items.0.question"), or "theme/<path>" for the theme, so errors from
 * these checks and from the API's 400s land next to the same field.
 */
export type FieldErrors = Record<string, string>;

export const fieldKey = (owner: string, path: (string | number)[]) =>
  `${owner}/${path.join('.')}`;

/** The error for a field, or for anything inside it (rich text, lists). */
export function errorAt(
  errors: FieldErrors,
  owner: string,
  path: (string | number)[]
): string | undefined {
  const key = fieldKey(owner, path);
  if (errors[key]) return errors[key];
  const inside = Object.keys(errors).find((k) => k.startsWith(`${key}.`));
  return inside ? errors[inside] : undefined;
}

function checkLink(
  out: FieldErrors,
  owner: string,
  path: (string | number)[],
  link: SectionLink
) {
  if (link.label.trim() === '')
    out[fieldKey(owner, [...path, 'label'])] = 'Enter the link text';
  if (!isSafeHref(link.href.trim()))
    out[fieldKey(owner, [...path, 'href'])] =
      link.href.trim() === '' ? 'Enter where the link goes' : LINK_RULE;
}

function checkImage(
  out: FieldErrors,
  owner: string,
  path: (string | number)[],
  url: string | null | undefined
) {
  if (url && !isSafeImageSrc(url)) out[fieldKey(owner, path)] = IMAGE_RULE;
}

/** What the API would refuse in one section's settings, by field. */
export function sectionErrors(section: Section): FieldErrors {
  const out: FieldErrors = {};
  const id = section.id;
  switch (section.type) {
    case 'hero':
      if (section.settings.button)
        checkLink(out, id, ['button'], section.settings.button);
      checkImage(out, id, ['imageUrl'], section.settings.imageUrl);
      break;
    case 'image_with_text':
      if (section.settings.button)
        checkLink(out, id, ['button'], section.settings.button);
      checkImage(out, id, ['imageUrl'], section.settings.imageUrl);
      break;
    case 'product_grid':
      if (
        section.settings.source === 'category' &&
        !section.settings.categoryId
      )
        out[fieldKey(id, ['categoryId'])] = 'Choose a category';
      break;
    case 'faq':
      section.settings.items.forEach((item, i) => {
        if (item.question.trim() === '')
          out[fieldKey(id, ['items', i, 'question'])] = 'Enter the question';
      });
      break;
    case 'testimonials':
      section.settings.items.forEach((item, i) => {
        if (item.quote.trim() === '')
          out[fieldKey(id, ['items', i, 'quote'])] = 'Enter the quote';
        if (item.name.trim() === '')
          out[fieldKey(id, ['items', i, 'name'])] = 'Enter a name';
        checkImage(out, id, ['items', i, 'photoUrl'], item.photoUrl);
      });
      break;
    case 'header':
      section.settings.links.forEach((l, i) =>
        checkLink(out, id, ['links', i], l)
      );
      break;
    case 'footer':
      section.settings.columns.forEach((c, ci) =>
        c.links.forEach((l, i) =>
          checkLink(out, id, ['columns', ci, 'links', i], l)
        )
      );
      break;
  }
  return out;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function themeErrors(theme: SiteTheme): FieldErrors {
  const out: FieldErrors = {};
  for (const [k, v] of Object.entries(theme.colors))
    if (!HEX.test(v))
      out[fieldKey('theme', ['colors', k])] =
        'Use a 6-digit hex colour like #1a73e8';
  checkImage(out, 'theme', ['logoUrl'], theme.logoUrl);
  return out;
}

/** A summary line for a section in the list (its title or heading). */
export function sectionSummary(section: Section): string {
  const s = section.settings as Record<string, unknown>;
  const pick = (v: unknown) =>
    typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
  switch (section.type) {
    case 'hero':
    case 'rich_text':
      return pick(s.heading) ?? '';
    case 'image_with_text':
      return pick(s.imageAlt) ?? '';
    case 'faq': {
      const n = section.settings.items.length;
      return `${pick(s.title) ?? 'FAQ'} · ${n} question${n === 1 ? '' : 's'}`;
    }
    case 'testimonials': {
      const n = section.settings.items.length;
      return `${pick(s.title) ?? 'Testimonials'} · ${n} quote${n === 1 ? '' : 's'}`;
    }
    default:
      return pick(s.title) ?? '';
  }
}

/** API validation issues as field errors, plus any that fit no field. */
export function issuesToErrors(
  details: unknown,
  owner: (
    path: (string | number)[]
  ) => { key: string; rest: (string | number)[] } | null
): { fields: FieldErrors; other: string[] } {
  const fields: FieldErrors = {};
  const other: string[] = [];
  if (!Array.isArray(details)) return { fields, other };
  for (const issue of details as {
    path?: (string | number)[];
    message?: string;
  }[]) {
    const message = issue.message ?? 'Invalid value';
    const target = owner(issue.path ?? []);
    if (target && target.rest.length > 0) {
      const key = fieldKey(target.key, target.rest);
      fields[key] ??= message;
    } else other.push(message);
  }
  return { fields, other };
}
