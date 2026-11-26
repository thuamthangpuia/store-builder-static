import { RichText } from '@/components/shop/RichText';
import { responsiveImage } from '@/lib/images';
import { isRichTextEmpty, isSafeImageSrc } from '@/lib/rich-text';
import type { SectionOf } from '@/lib/sections';
import { SectionButton } from './SafeLink';

/**
 * A banner: heading, text and a button over a plain or image background.
 * Over an image a dark scrim sits between the photo and the (white) text, so
 * it stays readable on any picture.
 */
export function HeroSection({
  section,
  isPageHeading,
  priority,
}: {
  section: SectionOf<'hero'>;
  /** The page's h1 (the home page's first hero); otherwise an h2. */
  isPageHeading: boolean;
  /** Near the top of the page: load the image eagerly. */
  priority: boolean;
}) {
  const { heading, text, button, imageUrl, align } = section.settings;
  const image = isSafeImageSrc(imageUrl) ? imageUrl : null;
  const Heading = isPageHeading ? 'h1' : 'h2';
  const hasText = !isRichTextEmpty(text);
  const classes = [
    'hero',
    align === 'center' ? 'hero-center' : 'hero-left',
    image ? 'has-image' : '',
  ];
  return (
    <section className={classes.filter(Boolean).join(' ')}>
      {image && (
        <img
          className="hero-bg"
          {...responsiveImage(image, '100vw')}
          alt=""
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
        />
      )}
      <div className="wrap hero-inner">
        {heading && <Heading className="hero-heading">{heading}</Heading>}
        {hasText && <RichText doc={text} className="prose hero-text" />}
        <SectionButton button={button} />
      </div>
    </section>
  );
}
