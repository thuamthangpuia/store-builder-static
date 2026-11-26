import { RichText } from '@/components/shop/RichText';
import { isRichTextEmpty, isSafeImageSrc } from '@/lib/rich-text';
import { responsiveImage } from '@/lib/images';
import type { SectionOf } from '@/lib/sections';
import { EmptySection } from './EmptySection';
import { SectionButton } from './SafeLink';

/** An image beside formatted text; stacks (image first) on narrow screens. */
export function ImageWithTextSection({
  section,
  preview,
}: {
  section: SectionOf<'image_with_text'>;
  preview: boolean;
}) {
  const { imageUrl, imageAlt, content, button, imagePosition } =
    section.settings;
  const image = isSafeImageSrc(imageUrl) ? imageUrl : null;
  const hasText = !isRichTextEmpty(content);
  if (!image && !hasText && !button?.label)
    return preview ? (
      <EmptySection label="Empty image with text section" />
    ) : null;
  const classes = [
    'section wrap iwt',
    image ? '' : 'no-image',
    imagePosition === 'right' ? 'iwt-image-right' : '',
  ];
  return (
    <section className={classes.filter(Boolean).join(' ')}>
      {image && (
        <div className="iwt-media">
          <img
            {...responsiveImage(image, '(max-width: 800px) 100vw, 560px')}
            alt={imageAlt}
            loading="lazy"
          />
        </div>
      )}
      <div className="iwt-body">
        {hasText && <RichText doc={content} />}
        <SectionButton button={button} />
      </div>
    </section>
  );
}
