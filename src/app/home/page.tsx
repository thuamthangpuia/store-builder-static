import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { DASHBOARD_HOST, ROOT_DOMAIN, siteUrl } from '@/lib/demo';

const TITLE = 'Store Builder — live demo';
const DESCRIPTION =
  'Branded online stores for small Indian businesses. Try the shopper, store owner and platform admin sides of a working demo.';

export async function generateMetadata(): Promise<Metadata> {
  // Absolute URLs for the sharing image: this request's own origin.
  const h = await headers();
  const scheme = h.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  const image = {
    url: '/landing/og.jpg',
    width: 1200,
    height: 630,
    alt: 'A Store Builder storefront next to its store owner dashboard',
  };
  return {
    metadataBase: new URL(`${scheme}://${h.get('host') ?? ROOT_DOMAIN}`),
    title: TITLE,
    description: DESCRIPTION,
    openGraph: {
      type: 'website',
      url: '/',
      siteName: 'Store Builder',
      title: TITLE,
      description: DESCRIPTION,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: TITLE,
      description: DESCRIPTION,
      images: [image],
    },
  };
}

/** A screenshot in a browser window frame, with the host in the address bar. */
function Shot(props: {
  name: string;
  host: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`frame ${props.className ?? ''}`}>
      <div className="frame-bar" aria-hidden="true">
        <span className="frame-dots" />
        <span className="frame-url">{props.host}</span>
      </div>
      <img
        src={`/landing/${props.name}-720.webp`}
        srcSet={`/landing/${props.name}-720.webp 720w, /landing/${props.name}-1200.webp 1200w`}
        sizes={props.sizes}
        width={1200}
        height={675}
        alt={props.alt}
        loading={props.priority === undefined ? 'lazy' : 'eager'}
        fetchPriority={props.priority ? 'high' : undefined}
        decoding="async"
      />
    </div>
  );
}

/** Small line icons, one stroke style (24px grid, 1.75 stroke). */
const ICONS = {
  bag: 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
  shield: 'M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6zM9 12l2 2 4-4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  layout: 'M4 4h16v16H4zM4 9h16M10 9v11',
  key: 'M8 14a4 4 0 1 1 3.5-6L21 8v3h-3v3h-3l-1.5-1.5A4 4 0 0 1 8 14z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#3b5bdb" />
      <path
        d="M9 12h14l-1.2 12.2a1.5 1.5 0 0 1-1.5 1.3h-8.6a1.5 1.5 0 0 1-1.5-1.3z"
        fill="#fff"
      />
      <path
        d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const FLOW = [
  ['Order placed', 'The shopper checks out on the store.'],
  [
    'Payment verified',
    'The server checks the signature and confirms the payment with Razorpay.',
  ],
  ['Receipt emailed', 'The shopper gets an order confirmation.'],
  ['Owner ships', 'Marked shipped in the dashboard, with a tracking number.'],
  ['Shipped email', 'The shopper gets the carrier and tracking number.'],
];

const BUILT: { icon: keyof typeof ICONS; title: string; body: string }[] = [
  {
    icon: 'globe',
    title: 'One web app, every host',
    body: "Next.js 16 and React 19 serve each store's storefront (server-rendered) and the dashboard, chosen by hostname.",
  },
  {
    icon: 'server',
    title: 'API',
    body: 'Express 5, Drizzle ORM and PostgreSQL, with input checked by Zod schemas.',
  },
  {
    icon: 'shield',
    title: 'Multi-tenancy',
    body: "Every store's rows carry its id, and Postgres row-level security limits each query to one store, so a missed filter returns nothing rather than another store's data.",
  },
  {
    icon: 'card',
    title: 'Razorpay',
    body: "Each store connects its own account. An order is paid only once the server has verified the signature and checked the payment with Razorpay; webhooks are de-duplicated and refunds can't be sent twice. (This demo uses a simulated provider.)",
  },
  {
    icon: 'receipt',
    title: 'GST',
    body: 'Prices include GST, split into CGST and SGST or IGST by place of supply, with a printable tax invoice.',
  },
  {
    icon: 'layout',
    title: 'Site editor',
    body: 'Section-based page layouts with a draft, a live preview and publish.',
  },
  {
    icon: 'key',
    title: 'Auth',
    body: 'Short-lived tokens and rotating refresh tokens in httpOnly cookies tied to one hostname, so a session on one store never reaches another.',
  },
];

/**
 * The landing page at the bare domain, shown only in demo mode (proxy.ts
 * rewrites ROOT_DOMAIN/ here; no other host can reach /home).
 */
export default async function LandingPage() {
  const [acme, kadam, pixel, login] = await Promise.all([
    siteUrl(`acme.${ROOT_DOMAIN}`),
    siteUrl(`kadam.${ROOT_DOMAIN}`),
    siteUrl(`pixel.${ROOT_DOMAIN}`),
    siteUrl(DASHBOARD_HOST, '/login'),
  ]);

  const stores = [
    {
      name: 'Acme Threads',
      img: 'acme',
      host: `acme.${ROOT_DOMAIN}`,
      href: acme,
      text: 'Handloom shirts, kurtas and stoles woven by small mills.',
    },
    {
      name: 'Kadam Footwear',
      img: 'kadam',
      host: `kadam.${ROOT_DOMAIN}`,
      href: kadam,
      text: 'Shoes in every colour and size, with cash on delivery and returns.',
    },
    {
      name: 'Pixel Press',
      img: 'pixel',
      host: `pixel.${ROOT_DOMAIN}`,
      href: pixel,
      text: 'Presets, templates and guides: digital downloads, in a dark theme.',
    },
  ];

  return (
    <div className="landing">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="landing-head">
        <a className="landing-brand" href="/">
          <Mark />
          Store Builder
        </a>
        <span className="landing-tag">Live demo</span>
        <nav aria-label="Main" className="landing-nav">
          <a href="#stores">Stores</a>
          <a href={login}>Dashboard</a>
          <a href="#built">How it&apos;s built</a>
        </nav>
      </header>

      <main id="main">
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="landing-hero-text">
            <h1 id="hero-title">Online stores for small Indian businesses</h1>
            <p className="landing-pitch">
              Each business gets its own branded store on a subdomain, a
              dashboard to run it, and payments into its own Razorpay account.
              Click around: no sign-up, no typing passwords.
            </p>
            <div className="landing-cta">
              <a className="btn btn-lg" href={login}>
                Try the store owner dashboard
              </a>
              <a className="btn btn-lg btn-secondary" href="#stores">
                Browse a store
              </a>
            </div>
            <p className="landing-note">
              Payments here are simulated, and all data resets every night, so
              try anything.
            </p>
          </div>
          <div className="landing-shots">
            <Shot
              name="acme"
              host={`acme.${ROOT_DOMAIN}`}
              alt="The Acme Threads storefront: a handloom hero photo under the store's menu."
              sizes="(min-width: 1024px) 560px, calc(88vw - 28px)"
              className="frame-store"
              priority
            />
            <Shot
              name="dash"
              host={DASHBOARD_HOST}
              alt="The store owner dashboard: sales, orders to ship and a 30-day sales chart."
              sizes="(min-width: 1024px) 380px, calc(60vw - 20px)"
              className="frame-dash"
              priority={false}
            />
          </div>
        </section>

        <section
          id="stores"
          aria-labelledby="stores-title"
          className="landing-section"
        >
          <h2 id="stores-title">Three demo stores, one template</h2>
          <p className="landing-lead">
            Each store looks its own through theme settings and page layouts
            alone.
          </p>
          <ul className="landing-stores">
            {stores.map((s) => (
              <li key={s.img} className="store-card">
                <Shot
                  name={s.img}
                  host={s.host}
                  alt=""
                  sizes="(min-width: 1024px) 340px, (min-width: 700px) 45vw, calc(100vw - 32px)"
                />
                <div className="store-card-body">
                  <h3>{s.name}</h3>
                  <p className="muted">{s.text}</p>
                  <a className="store-link" href={s.href}>
                    Visit store<span className="sr-only">: {s.name}</span>
                    <span aria-hidden="true"> →</span>
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="roles" className="landing-section">
          <h2 id="roles">Things to try</h2>
          <p className="landing-lead">Pick a side. Every login is one click.</p>
          <div className="landing-roles">
            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="bag" />
              </span>
              <h3>Shop as a customer</h3>
              <p className="muted">
                Acme Threads sells handloom clothing; Kadam Footwear sells shoes
                in every colour and size.
              </p>
              <ul>
                <li>
                  Check out with your own email and get the receipt in your
                  inbox.
                </li>
                <li>Pay with the simulated payment button, no card needed.</li>
                <li>Try cash on delivery at Kadam Footwear.</li>
                <li>
                  Sign in as the demo shopper to see past orders and ask for a
                  return.
                </li>
              </ul>
              <div className="landing-actions">
                <a className="btn" href={acme}>
                  Visit Acme Threads
                </a>
                <a className="btn btn-secondary" href={kadam}>
                  Visit Kadam Footwear
                </a>
              </div>
            </article>

            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="chart" />
              </span>
              <h3>Run a store</h3>
              <p className="muted">
                Log in as a store owner in one click and manage real orders.
              </p>
              <ul>
                <li>Mark your order shipped, with a tracking number.</li>
                <li>Issue a full or partial refund.</li>
                <li>
                  Edit the homepage in the site editor and preview it before
                  publishing.
                </li>
                <li>Approve a return request at Kadam Footwear.</li>
              </ul>
              <div className="landing-actions">
                <a className="btn" href={login}>
                  Log in as a store owner
                </a>
              </div>
            </article>

            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="layers" />
              </span>
              <h3>Platform admin</h3>
              <p className="muted">
                The operator&apos;s view across every store on the platform.
              </p>
              <ul>
                <li>See every store with its products and paid orders.</li>
                <li>
                  Open each storefront: one template, made distinct by theme
                  settings alone.
                </li>
                <li>
                  Log in as Acme&apos;s staff member to see what non-owners
                  can&apos;t change.
                </li>
              </ul>
              <div className="landing-actions">
                <a className="btn" href={login}>
                  Log in as platform admin
                </a>
              </div>
            </article>
          </div>
        </section>

        <section aria-labelledby="flow" className="landing-section">
          <h2 id="flow">How an order flows</h2>
          <p className="landing-lead">
            Place an order on a store, then follow it from the dashboard.
          </p>
          <ol className="landing-flow">
            {FLOW.map(([title, body], i) => (
              <li key={title}>
                <span className="flow-num" aria-hidden="true">
                  {i + 1}
                </span>
                <strong>{title}</strong>
                <span className="muted">{body}</span>
              </li>
            ))}
          </ol>
          <p className="landing-flow-note muted">
            Need to undo it? Refund all or part of an order from the dashboard;
            the shopper is emailed then too.
          </p>
        </section>

        <section
          id="built"
          aria-labelledby="built-title"
          className="landing-section"
        >
          <h2 id="built-title">How it&apos;s built</h2>
          <ul className="landing-built">
            {BUILT.map((b) => (
              <li key={b.title}>
                <span className="landing-card-icon">
                  <Icon name={b.icon} />
                </span>
                <h3>{b.title}</h3>
                <p className="muted">{b.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="landing-foot">
        <p className="landing-foot-brand">
          <Mark />
          Store Builder <span className="landing-tag">Live demo</span>
        </p>
        <nav aria-label="Footer" className="landing-foot-links">
          <a href={acme}>Acme Threads</a>
          <a href={kadam}>Kadam Footwear</a>
          <a href={pixel}>Pixel Press</a>
          <a href={login}>Dashboard</a>
        </nav>
        <p className="landing-foot-note muted">
          Product photos are free stock photos from Unsplash and Pexels. The
          stores, their stories and their reviews are made up.
        </p>
      </footer>
    </div>
  );
}
