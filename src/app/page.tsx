import type { Metadata } from 'next';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { withBase } from '@/lib/demo';

export const metadata: Metadata = {
  title: 'Store Builder — static demo',
  description:
    'Branded online stores for small Indian businesses: a static demo of the storefront and the store owner dashboard that runs in your browser.',
};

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
        src={withBase(`/landing/${props.name}-720.webp`)}
        srcSet={`${withBase(`/landing/${props.name}-720.webp`)} 720w, ${withBase(`/landing/${props.name}-1200.webp`)} 1200w`}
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
  ['Payment simulated', 'One click stands in for Razorpay; no money moves.'],
  ['In the dashboard', 'The owner sees the order under Orders straight away.'],
  ['Owner ships', 'Marked shipped in the dashboard, with a tracking number.'],
  ['Delivered or refunded', 'Mark it delivered, or refund all or part of it.'],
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

/** The demo's start page: what it is, and the way into the store and the dashboard. */
export default function LandingPage() {
  const store = withBase('/store/');
  const login = withBase('/dashboard/login/');

  return (
    <div className="landing">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <DemoBanner />
      <header className="landing-head">
        <a className="landing-brand" href={withBase('/')}>
          <Mark />
          Store Builder
        </a>
        <span className="landing-tag">Static demo</span>
        <nav aria-label="Main" className="landing-nav">
          <a href={store}>Store</a>
          <a href={login}>Dashboard</a>
          <a href="#built">How it&apos;s built</a>
        </nav>
      </header>

      <main id="main">
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="landing-hero-text">
            <h1 id="hero-title">Online stores for small Indian businesses</h1>
            <p className="landing-pitch">
              Each business gets its own branded store, a dashboard to run it,
              and payments into its own Razorpay account. Shop at Kadam
              Footwear, then follow your order from the owner&apos;s side.
            </p>
            <div className="landing-cta">
              <a className="btn btn-lg" href={store}>
                Browse the store
              </a>
              <a className="btn btn-lg btn-secondary" href={login}>
                Try the store owner dashboard
              </a>
            </div>
            <p className="landing-note">
              Everything here runs in your browser and is saved only there.
              Payments are simulated, and Reset demo at the top of the page puts
              it all back.
            </p>
          </div>
          <div className="landing-shots">
            <Shot
              name="kadam"
              host="Kadam Footwear"
              alt="The Kadam Footwear storefront: shoes under the store's menu."
              sizes="(min-width: 1024px) 560px, calc(88vw - 28px)"
              className="frame-store"
              priority
            />
            <Shot
              name="dash"
              host="Dashboard"
              alt="The store owner dashboard: sales, orders to ship and a 30-day sales chart."
              sizes="(min-width: 1024px) 380px, calc(60vw - 20px)"
              className="frame-dash"
              priority={false}
            />
          </div>
        </section>

        <section aria-labelledby="roles" className="landing-section">
          <h2 id="roles">Things to try</h2>
          <p className="landing-lead">
            Two sides of one store. The dashboard login is one click.
          </p>
          <div className="landing-roles">
            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="bag" />
              </span>
              <h3>Shop as a customer</h3>
              <p className="muted">
                Kadam Footwear sells shoes in every colour and size.
              </p>
              <ul>
                <li>Pick a colour and size, and add it to your cart.</li>
                <li>Pay with the simulated payment button, no card needed.</li>
                <li>Or choose cash on delivery and confirm the order.</li>
              </ul>
              <div className="landing-actions">
                <a className="btn" href={store}>
                  Visit Kadam Footwear
                </a>
              </div>
            </article>

            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="chart" />
              </span>
              <h3>Run the store</h3>
              <p className="muted">
                Log in as the owner and manage the order you just placed.
              </p>
              <ul>
                <li>Mark it shipped with a tracking number, then delivered.</li>
                <li>Issue a full or partial refund.</li>
                <li>
                  Change a price or add a product, and see it on the store.
                </li>
              </ul>
              <div className="landing-actions">
                <a className="btn" href={login}>
                  Log in as the store owner
                </a>
              </div>
            </article>

            <article className="landing-card">
              <span className="landing-card-icon">
                <Icon name="layers" />
              </span>
              <h3>Only in the full demo</h3>
              <p className="muted">These need the server.</p>
              <ul>
                <li>Emails, Razorpay and shopper accounts.</li>
                <li>Returns and exchanges.</li>
                <li>
                  The site editor, content pages, the platform admin and more
                  stores.
                </li>
              </ul>
            </article>
          </div>
        </section>

        <section aria-labelledby="flow" className="landing-section">
          <h2 id="flow">How an order flows</h2>
          <p className="landing-lead">
            Place an order on the store, then follow it from the dashboard.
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
            In the full app each step also emails the shopper, and payments go
            through Razorpay with the signature checked on the server.
          </p>
        </section>

        <section
          id="built"
          aria-labelledby="built-title"
          className="landing-section"
        >
          <h2 id="built-title">How it&apos;s built</h2>
          <p className="landing-lead">
            This copy is the real web app as a static export. Its API calls are
            answered in your browser from a snapshot of the seeded store, and
            your changes are kept in localStorage.
          </p>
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
          Store Builder <span className="landing-tag">Static demo</span>
        </p>
        <nav aria-label="Footer" className="landing-foot-links">
          <a href={store}>Kadam Footwear</a>
          <a href={login}>Dashboard</a>
        </nav>
        <p className="landing-foot-note muted">
          Product photos are free stock photos from Unsplash and Pexels. The
          store, its story and its reviews are made up.
        </p>
      </footer>
    </div>
  );
}
