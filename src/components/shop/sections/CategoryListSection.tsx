import Link from 'next/link';
import { responsiveImage } from '@/lib/images';
import { isSafeImageSrc } from '@/lib/rich-text';
import type { SectionOf, StoreLayout } from '@/lib/sections';
import { EmptySection } from './EmptySection';

export function CategoryListSection({
  section,
  layout,
  preview,
}: {
  section: SectionOf<'category_list'>;
  layout: StoreLayout;
  preview: boolean;
}) {
  const cats = layout.data.categories[section.id] ?? [];
  if (cats.length === 0)
    return preview ? (
      <EmptySection label="Category list: no categories to show yet" />
    ) : null;
  return (
    <section className="section wrap">
      {section.settings.title && (
        <div className="section-title">
          <h2>{section.settings.title}</h2>
        </div>
      )}
      <ul className="cats">
        {cats.map((c) => (
          <li key={c.id}>
            <Link
              href={`/store/products?category=${encodeURIComponent(c.slug)}`}
              className={`cat-tile${isSafeImageSrc(c.imageUrl) ? ' has-image' : ''}`}
            >
              {isSafeImageSrc(c.imageUrl) && (
                <img
                  {...responsiveImage(
                    c.imageUrl,
                    '(max-width: 640px) 50vw, 280px'
                  )}
                  alt=""
                  loading="lazy"
                />
              )}
              <span>{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
