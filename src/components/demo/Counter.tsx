'use client';

import { useRef, useState } from 'react';
import { withBase } from '@/lib/demo';

const PRODUCTS = [
  { name: 'Embroidered Mojari', price: '₹1,799', img: 'embroidered-mojari' },
  {
    name: 'Chelsea Suede Boot',
    price: '₹5,499',
    img: 'chelsea-suede-boot-sand',
  },
  { name: 'Canvas Low-Top', price: '₹1,299', img: 'canvas-low-top-maroon' },
  {
    name: 'Kolhapuri Leather Chappal',
    price: '₹1,199',
    img: 'kolhapuri-leather-chappal',
  },
];

/** What the owner can do next; an order past the last step is delivered. */
const STEPS = ['Mark shipped', 'Mark delivered'];
const STATES = ['placed', 'shipped', 'delivered'];
const MAX_ORDERS = 4;

interface Order {
  no: number;
  who: string;
  product: number;
  step: number;
}

const media = (img: string, width: number) =>
  withBase(`/media/seed-kadam-${img}.w${width}.webp`);

/**
 * Both sides of one store: order on the left, handle it on the right.
 * Only an illustration, kept in memory; the real demo's orders are separate.
 */
export function Counter(props: { store: string; login: string }) {
  const [picked, setPicked] = useState(0);
  const [orders, setOrders] = useState<Order[]>([
    { no: 1002, who: 'Sneha Bose', product: 1, step: 1 },
    { no: 1001, who: 'Priya Menon', product: 3, step: 2 },
  ]);
  const [status, setStatus] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const product = PRODUCTS[picked]!;

  function place() {
    const no = orders[0]!.no + 1;
    setOrders(
      [{ no, who: 'you', product: picked, step: 0 }, ...orders].slice(
        0,
        MAX_ORDERS
      )
    );
    setStatus(`Order ${no} placed: ${product.name}. The owner can see it.`);
  }

  function advance(order: Order) {
    const step = order.step + 1;
    setOrders(orders.map((o) => (o.no === order.no ? { ...o, step } : o)));
    setStatus(`Order ${order.no} ${STATES[step]}.`);
    // The button goes once delivered; keep keyboard focus in the list.
    if (step === STEPS.length) list.current?.focus();
  }

  return (
    <div className="counter">
      <section className="counter-buy" aria-labelledby="counter-buy">
        <h2 id="counter-buy">You&apos;re the customer</h2>
        <div className="counter-photo">
          <img
            src={media(product.img, 1200)}
            srcSet={`${media(product.img, 480)} 480w, ${media(product.img, 1200)} 1200w`}
            sizes="(min-width: 801px) 44vw, 100vw"
            alt={product.name}
            fetchPriority="high"
          />
        </div>
        <div className="counter-thumbs" role="group" aria-label="Choose a shoe">
          {PRODUCTS.map((p, i) => (
            <button
              key={p.img}
              type="button"
              aria-label={p.name}
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
            >
              <img src={media(p.img, 160)} alt="" width={64} height={64} />
            </button>
          ))}
        </div>
        <div className="counter-row">
          <p>
            <strong>{product.name}</strong>
            {product.price}
          </p>
          <button type="button" className="counter-btn" onClick={place}>
            Place order
          </button>
        </div>
      </section>

      <section className="counter-sell" aria-labelledby="counter-sell">
        <h2 id="counter-sell">You&apos;re the owner</h2>
        <ul ref={list} tabIndex={-1} aria-label="Orders">
          {orders.map((o) => {
            const p = PRODUCTS[o.product]!;
            const next = STEPS[o.step];
            return (
              <li key={o.no} className={o.who === 'you' ? 'counter-new' : ''}>
                <img src={media(p.img, 160)} alt="" width={56} height={56} />
                <div>
                  <strong>{p.name}</strong>
                  <small>
                    Order {o.no}, {o.who}, {p.price}
                  </small>
                </div>
                {next ? (
                  <button
                    type="button"
                    aria-label={`${next}: order ${o.no}`}
                    onClick={() => advance(o)}
                  >
                    {next}
                  </button>
                ) : (
                  <span>Delivered</span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="counter-row">
          <a className="counter-btn" href={props.login}>
            Open the real dashboard
          </a>
          <a className="counter-link" href={props.store}>
            Open the real store
          </a>
        </div>
      </section>
      <p className="sr-only" role="status">
        {status}
      </p>
    </div>
  );
}
