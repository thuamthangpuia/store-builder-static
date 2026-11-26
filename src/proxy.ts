import { NextResponse, type NextRequest } from 'next/server';
import {
  looksLikeToken,
  PREVIEW_COOKIE,
  PREVIEW_EXIT,
  PREVIEW_PARAM,
  previewMaxAge,
} from '@/lib/preview';

const DASHBOARD_HOST = process.env.DASHBOARD_HOST ?? 'app.localhost';
const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? 'localhost';
// Read at runtime, so one build serves the public demo and a normal install.
const DEMO = process.env.DEMO_MODE === 'true';

/**
 * Who may show a page in a frame. Storefronts: only the dashboard (the site
 * editor's live preview), on any port and on the storefront's own scheme
 * (or https). The dashboard itself: nobody. X-Frame-Options can't name an
 * allowed origin, so storefronts rely on CSP frame-ancestors alone.
 */
function setFramingHeaders(res: NextResponse, isDashboard: boolean) {
  if (isDashboard) {
    res.headers.set('Content-Security-Policy', "frame-ancestors 'none'");
    res.headers.set('X-Frame-Options', 'DENY');
  } else {
    res.headers.set(
      'Content-Security-Policy',
      `frame-ancestors ${DASHBOARD_HOST}:*`
    );
  }
}

function previewCookie(
  req: NextRequest,
  value: string,
  maxAge: number
): string[] {
  const secure =
    req.nextUrl.protocol === 'https:' ||
    req.headers.get('x-forwarded-proto') === 'https';
  const base = `${PREVIEW_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly`;
  // Normally a first-party cookie. In a cross-site frame (the dashboard's
  // preview iframe when the dashboard and store aren't on one site, e.g.
  // app.localhost vs acme.localhost in development) a SameSite=Lax cookie is
  // refused, so there it is a partitioned cookie: kept only under the
  // dashboard as the top-level site, so it never applies outside that frame.
  const crossSiteFrame =
    req.headers.get('sec-fetch-dest') === 'iframe' &&
    req.headers.get('sec-fetch-site') === 'cross-site';
  if (crossSiteFrame) return [`${base}; SameSite=None; Secure; Partitioned`];
  return [`${base}; SameSite=Lax${secure ? '; Secure' : ''}`];
}

/**
 * `?preview=<token>` stores the token in a cookie and `?preview=exit` clears
 * it; both redirect to the same URL without the parameter, so the token
 * doesn't stay in the address bar or history.
 */
function previewRedirect(req: NextRequest): NextResponse | null {
  const value = req.nextUrl.searchParams.get(PREVIEW_PARAM);
  if (value === null || req.method !== 'GET') return null;
  const target = req.nextUrl.clone();
  target.searchParams.delete(PREVIEW_PARAM);
  const res = NextResponse.redirect(target, 303);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  const maxAge =
    value !== PREVIEW_EXIT && looksLikeToken(value) ? previewMaxAge(value) : 0;
  if (maxAge > 0) {
    for (const c of previewCookie(req, value, maxAge))
      res.headers.append('Set-Cookie', c);
  } else {
    // Clear both kinds; a cookie is only removed by a matching one.
    res.headers.append(
      'Set-Cookie',
      `${PREVIEW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
    res.headers.append(
      'Set-Cookie',
      `${PREVIEW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Secure; Partitioned`
    );
  }
  return res;
}

/**
 * One Next.js app serves every host:
 *   app.localhost/...        -> /d/...            (merchant dashboard)
 *   <slug>.localhost/...     -> /s/<host>/...     (that store's storefront)
 * /api/* is the same-origin proxy to the Express API and is not rewritten.
 * Every path is rewritten, so /s/<other-host> can't be reached from another
 * store's hostname.
 */
export function proxy(req: NextRequest) {
  const res = route(req);
  // The public demo stays out of search engines.
  if (DEMO) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

function route(req: NextRequest): NextResponse {
  const host = (req.headers.get('host') ?? '').split(':')[0]!.toLowerCase();
  const url = req.nextUrl.clone();
  if (DEMO && url.pathname === '/robots.txt') {
    return new NextResponse('User-agent: *\nDisallow: /\n', {
      headers: { 'Content-Type': 'text/plain' },
    });
  }
  const isRoot = host === ROOT_DOMAIN || host === `www.${ROOT_DOMAIN}`;
  // In demo mode the bare domain is the landing page (app/home).
  if (DEMO && isRoot) {
    if (url.pathname !== '/') return NextResponse.redirect(new URL('/', url));
    url.pathname = '/home';
    const res = NextResponse.rewrite(url);
    setFramingHeaders(res, true);
    return res;
  }
  // The bare domain has no store: send people to the dashboard (a marketing site can live here later).
  if (isRoot) {
    url.hostname = DASHBOARD_HOST;
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }
  const isDashboard = host === DASHBOARD_HOST;
  // The Theme page became the site editor.
  if (isDashboard && url.pathname === '/theme') {
    url.pathname = '/site';
    return NextResponse.redirect(url, 308);
  }
  if (!isDashboard) {
    const redirect = previewRedirect(req);
    if (redirect) return redirect;
  }
  const rest = url.pathname === '/' ? '' : url.pathname;
  url.pathname = isDashboard ? `/d${rest}` : `/s/${host}${rest}`;
  const res = NextResponse.rewrite(url);
  setFramingHeaders(res, isDashboard);
  return res;
}

export const config = {
  // icon.svg: the favicon (app/icon.svg), the same file on every host.
  // landing/: the landing page's images (public/landing), served as files.
  matcher: ['/((?!api/|_next/|favicon.ico|icon.svg|landing/).*)'],
};
