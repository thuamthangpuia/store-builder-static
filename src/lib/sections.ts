import type { RichTextDoc } from './rich-text';
import type { ProductCard, SiteTheme } from './types';

export type { SiteTheme };

/*
 * Site layouts as GET /store/layout/:template returns them. The API
 * (apps/api/src/lib/sections.ts) defines and checks every section type; the
 * storefront still re-checks links and image URLs when rendering, and skips
 * any section type it doesn't know.
 */

export type Template =
  'home' | 'product' | 'list' | 'page' | 'header' | 'footer';

export type SectionLink = { label: string; href: string };

export type SectionSettings = {
  hero: {
    heading: string;
    text: RichTextDoc;
    button: SectionLink | null;
    imageUrl: string | null;
    align: 'left' | 'center';
  };
  rich_text: { heading?: string; content: RichTextDoc };
  image_with_text: {
    imageUrl: string | null;
    imageAlt: string;
    content: RichTextDoc;
    button?: SectionLink | null;
    imagePosition: 'left' | 'right';
  };
  product_grid: {
    title: string;
    source: 'featured' | 'newest' | 'category';
    categoryId?: string | null;
    limit: number;
  };
  category_list: { title: string; categoryIds: string[] };
  faq: { title: string; items: { question: string; answer: RichTextDoc }[] };
  testimonials: {
    title: string;
    items: { quote: string; name: string; photoUrl?: string | null }[];
  };
  product_details: Record<string, never>;
  product_listing: Record<string, never>;
  page_content: Record<string, never>;
  header: {
    links: SectionLink[];
    autoCategories: boolean;
    showSearch: boolean;
  };
  footer: {
    text: RichTextDoc;
    columns: { title: string; links: SectionLink[] }[];
    showPageLinks: boolean;
  };
};

export type SectionType = keyof SectionSettings;

export type SectionOf<T extends SectionType> = {
  id: string;
  type: T;
  settings: SectionSettings[T];
};

export type Section = { [T in SectionType]: SectionOf<T> }[SectionType];

export type CategoryRef = {
  id: string;
  name: string;
  slug: string;
  /** The tile photo (category list section), if the merchant set one. */
  imageUrl?: string | null;
};

export type StoreLayout = {
  template: Template;
  /** True when this is the draft (preview mode). */
  preview: boolean;
  sections: Section[];
  header: SectionOf<'header'>;
  footer: SectionOf<'footer'>;
  theme: SiteTheme;
  themeVersion: number;
  data: {
    products: Record<string, ProductCard[]>;
    categories: Record<string, CategoryRef[]>;
  };
  dropped: number;
  /**
   * Set by the web app (not the API): a preview was asked for but the API
   * refused the token (expired, or for another store), so this is the
   * published layout instead.
   */
  previewRefused?: boolean;
};
