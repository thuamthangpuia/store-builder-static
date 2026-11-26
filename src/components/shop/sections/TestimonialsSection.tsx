import { imageAt } from '@/lib/images';
import { isSafeImageSrc } from '@/lib/rich-text';
import type { SectionOf } from '@/lib/sections';
import { EmptySection } from './EmptySection';

/** Customer quotes as cards, each with a name and an optional photo. */
export function TestimonialsSection({
  section,
  preview,
}: {
  section: SectionOf<'testimonials'>;
  preview: boolean;
}) {
  const { title, items } = section.settings;
  if (items.length === 0)
    return preview ? (
      <EmptySection label="Testimonials: no quotes yet" />
    ) : null;
  return (
    <section className="section wrap">
      {title && (
        <div className="section-title">
          <h2>{title}</h2>
        </div>
      )}
      <ul className="testimonials">
        {items.map((item, i) => {
          const photo = isSafeImageSrc(item.photoUrl) ? item.photoUrl : null;
          return (
            <li key={i}>
              <figure className="testimonial">
                <blockquote>
                  <p>{item.quote}</p>
                </blockquote>
                <figcaption>
                  {photo && (
                    <img
                      src={imageAt(photo, 160)}
                      alt=""
                      width={44}
                      height={44}
                      loading="lazy"
                    />
                  )}
                  <span>{item.name}</span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
