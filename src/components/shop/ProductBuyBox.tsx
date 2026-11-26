'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { imageAt, responsiveImage } from '@/lib/images';
import { shippingText } from '@/lib/shipping';
import type { Cart, ProductDetail } from '@/lib/types';
import { notifyCartChanged } from './CartBadge';

type Variant = ProductDetail['variants'][number];

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function ProductBuyBox({
  product,
  acceptingOrders,
  initialVariantId,
}: {
  product: ProductDetail;
  acceptingOrders: boolean;
  initialVariantId?: string;
}) {
  const { options, variants } = product;
  const start =
    variants.find((v) => v.id === initialVariantId) ??
    variants.find((v) => v.inStock) ??
    variants[0];
  const [selected, setSelected] = useState<string[]>(start?.options ?? []);
  const [image, setImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const track = useRef<HTMLDivElement>(null);
  const buyRow = useRef<HTMLDivElement>(null);
  // The phone bar shows once the main Add to cart button is scrolled past.
  const [pastBuy, setPastBuy] = useState(false);
  // The other photos load after the page has (so they don't hold up the
  // first one); until then their slides are empty.
  const [warm, setWarm] = useState(false);

  useEffect(() => {
    const go = () => setWarm(true);
    if (document.readyState === 'complete') return go();
    window.addEventListener('load', go, { once: true });
    return () => window.removeEventListener('load', go);
  }, []);

  useEffect(() => {
    const el = buyRow.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) =>
      setPastBuy(!e!.isIntersecting && e!.boundingClientRect.top < 0)
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const variant: Variant | undefined =
    options.length === 0
      ? variants[0]
      : variants.find((v) =>
          v.options.every((x, i) => same(x, selected[i] ?? ''))
        );
  const maxQty = variant?.lowStock ?? 10;

  // The option the merchant tagged photos with (usually Colour).
  const imageOption = options.findIndex((o) =>
    o.values.some((v) =>
      product.images.some((im) => im.optionValue === v.value)
    )
  );
  const images = useMemo(() => {
    if (imageOption < 0) return product.images;
    const value = selected[imageOption];
    const tagged = product.images.filter((im) => im.optionValue === value);
    const shared = product.images.filter((im) => !im.optionValue);
    return tagged.length + shared.length > 0
      ? [...tagged, ...shared]
      : product.images;
  }, [product.images, imageOption, selected]);
  const shown = images[Math.min(image, images.length - 1)];

  // Another colour's photos start at the first one.
  useEffect(() => {
    track.current?.scrollTo({ left: 0 });
  }, [images]);

  function showImage(i: number) {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    el.scrollTo({
      left: i * el.clientWidth,
      behavior: reduce.matches ? 'auto' : 'smooth',
    });
  }

  /** Is there an in-stock variant with this value, keeping the other choices? */
  function availability(i: number, value: string): 'in' | 'out' | 'none' {
    const matches = variants.filter(
      (v) =>
        same(v.options[i] ?? '', value) &&
        v.options.every((x, j) => j === i || same(x, selected[j] ?? ''))
    );
    if (matches.length === 0) return 'none';
    return matches.some((v) => v.inStock) ? 'in' : 'out';
  }

  function choose(i: number, value: string) {
    const next = selected.map((x, j) => (j === i ? value : x));
    let match = variants.find((v) =>
      v.options.every((x, j) => same(x, next[j] ?? ''))
    );
    // That combination isn't sold or is sold out: keep this choice and move
    // the others to the closest variant that's in stock.
    if (!match || !match.inStock) {
      const withValue = variants.filter((v) => same(v.options[i] ?? '', value));
      const score = (v: Variant) =>
        v.options.filter((x, j) => same(x, next[j] ?? '')).length;
      match =
        withValue
          .filter((v) => v.inStock)
          .sort((a, b) => score(b) - score(a))[0] ??
        match ??
        withValue[0];
    }
    setSelected(match ? match.options : next);
    setQty(1);
    if (i === imageOption) setImage(0);
    if (match && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('variant', match.id);
      window.history.replaceState(null, '', url);
    }
  }

  /** Radio group keys: the arrows (and Home/End) move and choose. */
  function pickerKeys(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')
    );
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? buttons.length - 1
          : (at + step! + buttons.length) % buttons.length;
    e.preventDefault();
    buttons[next]?.focus();
    buttons[next]?.click();
  }

  const canAdd = !busy && Boolean(variant?.inStock) && acceptingOrders;
  const addLabel = !acceptingOrders
    ? 'Not taking orders yet'
    : !variant?.inStock
      ? 'Sold out'
      : busy
        ? 'Adding…'
        : 'Add to cart';

  async function add() {
    if (!variant) return;
    setBusy(true);
    setMessage(null);
    try {
      const cart = await api<Cart>('/store/cart/items', {
        body: { variantId: variant.id, quantity: qty },
      });
      notifyCartChanged(cart);
      setMessage({ ok: true, text: 'Added to your cart.' });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pdp">
      <div className="pdp-gallery">
        {/* Swipe on touch (CSS scroll snap); the thumbnails scroll to a photo. */}
        <div
          ref={track}
          className="main pdp-slides"
          onScroll={(e) => {
            const el = e.currentTarget;
            setImage(Math.round(el.scrollLeft / el.clientWidth));
          }}
          {...(images.length > 1 && {
            role: 'region',
            'aria-label': 'Product photos',
            tabIndex: 0,
          })}
        >
          {images.map((img, i) =>
            i === 0 || warm ? (
              <img
                key={img.url}
                {...responsiveImage(img.url, '(max-width: 800px) 100vw, 600px')}
                alt={img.alt}
                {...(i === 0
                  ? { fetchPriority: 'high' as const }
                  : { loading: 'lazy' as const })}
              />
            ) : (
              <span key={img.url} className="slide-wait" />
            )
          )}
        </div>
        {images.length > 1 && (
          <div className="pdp-thumbs">
            {images.map((img, i) => (
              <button
                key={img.url}
                type="button"
                className={img === shown ? 'active' : ''}
                aria-label={`Image ${i + 1} of ${images.length}`}
                aria-pressed={img === shown}
                onClick={() => showImage(i)}
              >
                <img src={imageAt(img.url, 160)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="pdp-info">
        <h1>{product.title}</h1>
        {variant ? (
          <div className="price">
            {money(variant.price)}
            {variant.compareAtPrice &&
              variant.compareAtPrice > variant.price && (
                <s>{money(variant.compareAtPrice)}</s>
              )}
            <div className="muted small">
              Inclusive of GST
              {product.type === 'digital' ? ' · Instant download' : ''}
            </div>
          </div>
        ) : (
          <p className="muted">This combination isn&apos;t available.</p>
        )}

        {options.map((o, i) => {
          const swatches = o.values.some((v) => v.swatch);
          return (
            <div key={o.name} className="option-picker">
              <div className="small">
                <strong>{o.name}:</strong> {selected[i]}
              </div>
              <div
                className={`variant-picker${swatches ? ' swatches' : ''}`}
                role="radiogroup"
                aria-label={o.name}
                onKeyDown={pickerKeys}
              >
                {o.values.map((v) => {
                  const state = availability(i, v.value);
                  const active = same(selected[i] ?? '', v.value);
                  return (
                    <button
                      key={v.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
                      aria-label={
                        state === 'in' ? v.value : `${v.value}, sold out`
                      }
                      title={state === 'in' ? v.value : `${v.value}: sold out`}
                      className={[
                        active ? 'active' : '',
                        state !== 'in' ? 'unavailable' : '',
                      ].join(' ')}
                      disabled={
                        state === 'none' &&
                        !variants.some((x) => same(x.options[i] ?? '', v.value))
                      }
                      onClick={() => choose(i, v.value)}
                    >
                      {v.swatch ? (
                        <span
                          className="swatch"
                          style={{ background: v.swatch }}
                        />
                      ) : (
                        v.value
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {variant?.lowStock && (
          <p className="small low-stock">Only {variant.lowStock} left</p>
        )}
        {message && (
          <div
            className={`alert ${message.ok ? 'alert-ok' : 'alert-error'}`}
            role={message.ok ? 'status' : 'alert'}
          >
            {message.text}
            {message.ok && (
              <>
                {' '}
                <Link href="/store/cart">View cart</Link>
              </>
            )}
          </div>
        )}
        <div className="row" ref={buyRow}>
          {product.type === 'physical' && (
            <div className="qty" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Fewer"
              >
                −
              </button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                aria-label="More"
              >
                +
              </button>
            </div>
          )}
          <button
            className="btn"
            style={{ flex: 1, padding: '12px 18px' }}
            disabled={!canAdd}
            onClick={add}
          >
            {addLabel}
          </button>
        </div>

        <ul className="pdp-trust">
          <li>
            <Icon d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />
            <div>
              <strong>{product.returns.summary}</strong>
              {product.returns.conditions && (
                <div className="muted">{product.returns.conditions}</div>
              )}
            </div>
          </li>
          {product.shipping ? (
            <li>
              <Icon d="M2 6h12v10H2zM14 9h4l4 4v3h-8M6 19.5a1.5 1.5 0 1 0 0-.01M18 19.5a1.5 1.5 0 1 0 0-.01" />
              <div>
                <strong>{shippingText(product.shipping)}</strong>
              </div>
            </li>
          ) : (
            <li>
              <Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              <div>
                <strong>Instant download</strong>
                <div className="muted">Your files are ready after payment.</div>
              </div>
            </li>
          )}
          {product.type === 'physical' && (
            <li>
              <Icon d="M3 6h18v12H3zM3 10h18M7 15h3" />
              <div>
                <strong>
                  {product.cod
                    ? 'Cash on delivery available'
                    : 'Prepaid only (no cash on delivery)'}
                </strong>
              </div>
            </li>
          )}
        </ul>

        {product.description && (
          <div className="desc">{product.description}</div>
        )}
      </div>
      {/* Phones only (CSS): Add to cart stays in reach once scrolled past. */}
      <div className="sticky-buy" hidden={!pastBuy}>
        <div className="sticky-buy-info">
          <span className="sticky-buy-title">{product.title}</span>
          {variant && <span className="price">{money(variant.price)}</span>}
        </div>
        <button className="btn" disabled={!canAdd} onClick={add}>
          {addLabel}
        </button>
      </div>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
