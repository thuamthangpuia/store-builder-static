import { RichText } from '@/components/shop/RichText';
import type { SectionOf } from '@/lib/sections';
import { EmptySection } from './EmptySection';

/**
 * Questions and answers as native <details>/<summary>: keyboard use and the
 * expanded/collapsed state for screen readers come from the browser, and it
 * works without JavaScript.
 */
export function FaqSection({
  section,
  preview,
}: {
  section: SectionOf<'faq'>;
  preview: boolean;
}) {
  const { title, items } = section.settings;
  if (items.length === 0)
    return preview ? <EmptySection label="FAQ: no questions yet" /> : null;
  return (
    <section className="section wrap faq">
      {title && (
        <div className="section-title">
          <h2>{title}</h2>
        </div>
      )}
      <div className="faq-list">
        {items.map((item, i) => (
          <details key={i} className="faq-item">
            <summary>{item.question}</summary>
            <RichText doc={item.answer} className="prose faq-answer" />
          </details>
        ))}
      </div>
    </section>
  );
}
