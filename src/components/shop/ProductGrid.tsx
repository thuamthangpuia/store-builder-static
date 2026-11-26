import Link from 'next/link';
import { money } from '@/lib/format';
import { responsiveImage } from '@/lib/images';
import type { ProductCard } from '@/lib/types';

/** Two columns on phones, cards of about 220–280px on wider screens. */
const SIZES = '(max-width: 640px) 50vw, 280px';

export function ProductGrid({
  items,
  eager = 0,
}: {
  items: ProductCard[];
  /** How many cards are at the top of the page: their image isn't lazy. */
  eager?: number;
}) {
  if (items.length === 0) return <p className="muted">No products here yet.</p>;
  return (
    <div className="products">
      {items.map((p, i) => (
        <Link
          key={p.id}
          href={`/store/product/?slug=${p.slug}`}
          className="product-card"
        >
          <div className="img">
            {p.image && (
              <img
                {...responsiveImage(p.image.url, SIZES)}
                alt={p.image.alt}
                loading={i < eager ? 'eager' : 'lazy'}
              />
            )}
            {p.image && p.hoverImage && (
              <img
                className="img-hover"
                {...responsiveImage(p.hoverImage.url, SIZES)}
                alt=""
                loading="lazy"
              />
            )}
          </div>
          <div className="title">{p.title}</div>
          {p.swatches.length > 1 && (
            <div
              className="card-swatches"
              aria-label={`${p.swatches.length} colours`}
            >
              {p.swatches.map((s) => (
                <span
                  key={s.value}
                  className="swatch"
                  title={s.value}
                  style={{ background: s.swatch }}
                />
              ))}
            </div>
          )}
          <div className="price">
            {p.maxPrice > p.price && <span className="from">From </span>}
            {money(p.price)}
            {p.compareAtPrice && p.compareAtPrice > p.price && (
              <s>{money(p.compareAtPrice)}</s>
            )}
            {!p.inStock && <span className="tag">Sold out</span>}
            {p.type === 'digital' && p.inStock && (
              <span className="tag">Download</span>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
