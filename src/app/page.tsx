import type { Metadata } from 'next';
import { Hanken_Grotesk } from 'next/font/google';
import { Counter } from '@/components/demo/Counter';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { withBase } from '@/lib/demo';

// Downloaded at build time and served with the site.
const font = Hanken_Grotesk({ subsets: ['latin', 'latin-ext'] });

export const metadata: Metadata = {
  title: 'Store Builder — static demo',
  description:
    'Branded online stores for small Indian businesses: a static demo of the storefront and the store owner dashboard that runs in your browser.',
};

const BUILT = [
  [
    'Web app',
    'Next.js 16 and React 19. One app serves every store and the dashboard, chosen by hostname.',
  ],
  ['API', 'Express 5, Drizzle ORM and PostgreSQL, with Zod checking input.'],
  [
    'Multi-tenancy',
    'Postgres row-level security keeps each query inside one store.',
  ],
  [
    'Razorpay',
    'Each store connects its own account. Signatures are verified on the server before an order counts as paid.',
  ],
  [
    'GST',
    'CGST and SGST, or IGST, by place of supply, with a printable tax invoice.',
  ],
  [
    'Site editor',
    'Section-based layouts with a draft, live preview and publish.',
  ],
  [
    'Sign-in',
    'Rotating tokens in httpOnly cookies tied to one hostname, so a session on one store never reaches another.',
  ],
  [
    'Only in the full demo',
    'Emails, real Razorpay payments, shopper accounts, returns, the site editor, content pages, the platform admin and more stores. These need the server.',
  ],
];

/** The demo's start page: what it is, and the way into the store and the dashboard. */
export default function LandingPage() {
  const store = withBase('/store/');
  const login = withBase('/dashboard/login/');

  return (
    <div className={`landing ${font.className}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <DemoBanner />
      <nav aria-label="Main" className="landing-nav">
        <a className="landing-brand" href={withBase('/')}>
          Store Builder
        </a>
        <a href={store}>Store</a>
        <a href={login}>Dashboard</a>
        <a href="#built">How it&apos;s built</a>
      </nav>

      <main id="main">
        <header className="landing-hero">
          <h1>Online stores for small Indian businesses</h1>
          <p>
            A branded shop for the customer and a dashboard for the owner. Place
            an order, then watch it reach the owner.
          </p>
        </header>

        <Counter store={store} login={login} />

        <section
          id="built"
          aria-labelledby="built-title"
          className="landing-built"
        >
          <div>
            <h2 id="built-title">How it&apos;s built</h2>
            <p>
              This copy is the real web app as a static export. Its API calls
              are answered in your browser, and your changes are kept only
              there.
            </p>
          </div>
          <dl>
            {BUILT.map(([title, body]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="landing-foot">
        Payments are simulated and no money moves. Product photos are free stock
        photos from Unsplash and Pexels. The store, its story and its reviews
        are made up.
      </footer>
    </div>
  );
}
