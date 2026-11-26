import { RichText } from '@/components/shop/RichText';
import { isRichTextEmpty } from '@/lib/rich-text';
import type { SectionOf } from '@/lib/sections';
import { EmptySection } from './EmptySection';

export function RichTextSection({
  section,
  preview,
}: {
  section: SectionOf<'rich_text'>;
  preview: boolean;
}) {
  const { heading, content } = section.settings;
  const hasText = !isRichTextEmpty(content);
  if (!heading && !hasText)
    return preview ? <EmptySection label="Empty text section" /> : null;
  return (
    <section className="section wrap text-block">
      {heading && <h2>{heading}</h2>}
      {hasText && <RichText doc={content} />}
    </section>
  );
}
