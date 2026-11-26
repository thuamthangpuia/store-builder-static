import type { ReactNode } from 'react';
import type { Section, StoreLayout } from '@/lib/sections';
import { CategoryListSection } from './CategoryListSection';
import { FaqSection } from './FaqSection';
import { HeroSection } from './HeroSection';
import { ImageWithTextSection } from './ImageWithTextSection';
import { ProductGridSection } from './ProductGridSection';
import { RichTextSection } from './RichTextSection';
import { TestimonialsSection } from './TestimonialsSection';

/** The page's own content, rendered where its required section sits. */
export type SectionSlots = {
  product_details?: ReactNode;
  product_listing?: ReactNode;
  page_content?: ReactNode;
};

/**
 * The home page's h1: its first hero with a heading. Other templates have
 * their own h1 (product title, listing title, page title), so heroes there
 * use h2. -1 when there is none (the home page then adds a hidden h1).
 */
export function pageHeadingIndex(layout: StoreLayout): number {
  if (layout.template !== 'home') return -1;
  return layout.sections.findIndex(
    (s) => s.type === 'hero' && s.settings.heading.trim() !== ''
  );
}

/**
 * A template's sections, in order. Unknown section types (e.g. from a newer
 * API) are skipped silently.
 */
export function Sections({
  layout,
  slots = {},
}: {
  layout: StoreLayout;
  slots?: SectionSlots;
}) {
  const preview = layout.preview;
  const h1 = pageHeadingIndex(layout);
  const render = (s: Section, i: number): ReactNode => {
    switch (s.type) {
      case 'hero':
        return (
          <HeroSection section={s} isPageHeading={i === h1} priority={i < 2} />
        );
      case 'rich_text':
        return <RichTextSection section={s} preview={preview} />;
      case 'image_with_text':
        return <ImageWithTextSection section={s} preview={preview} />;
      case 'product_grid':
        return (
          <ProductGridSection section={s} layout={layout} preview={preview} />
        );
      case 'category_list':
        return (
          <CategoryListSection section={s} layout={layout} preview={preview} />
        );
      case 'faq':
        return <FaqSection section={s} preview={preview} />;
      case 'testimonials':
        return <TestimonialsSection section={s} preview={preview} />;
      case 'product_details':
      case 'product_listing':
      case 'page_content':
        return slots[s.type] ?? null;
      default:
        return null;
    }
  };
  return (
    <div className="sections">
      {layout.sections.map((s, i) => {
        const node = render(s, i);
        // The data attributes let the editor's preview find a section.
        return node ? (
          <div key={s.id} data-section-id={s.id} data-section-type={s.type}>
            {node}
          </div>
        ) : null;
      })}
    </div>
  );
}
