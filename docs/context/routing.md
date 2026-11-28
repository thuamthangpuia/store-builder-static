# Routing and the static export

## Static export

`next.config.ts`:

```ts
output: 'export',          // next build writes plain files to out/
basePath,                  // process.env.NEXT_PUBLIC_BASE_PATH ?? ''
trailingSlash: true,       // every page is <path>/index.html
poweredByHeader: false,
```

Consequences:

- No server code at all: no route handlers, no middleware/proxy, no
  `headers()`, no dynamic rendering. The real app's `src/proxy.ts`,
  `src/app/api/[...path]/route.ts`, `src/lib/api-server.ts` and the
  `server-only` demo helpers were removed.
- A dynamic segment like `[id]` must be listed at build time
  (`generateStaticParams`). Products and orders created in the browser cannot
  be known at build time, so their pages use **query strings** instead (below).
- `trailingSlash: true` makes `/store/` resolve to `store/index.html` on any
  static host, including GitHub Pages.
- `src/app/not-found.tsx` is exported as `404.html`, which GitHub Pages
  serves for unknown paths.

## Base path

GitHub Pages serves a project site at `https://<user>.github.io/<repo>/`.
Set `NEXT_PUBLIC_BASE_PATH=/<repo>` when building. It is used in two ways:

| Where                                     | How the base path gets in                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| `next/link`, `router.push/replace`        | Next adds `basePath` itself. Write `/store/...` and `/dashboard/...`.              |
| Plain `<a href>`, `<img src>`, `location` | Wrap with `withBase(path)` from `src/lib/demo.ts`.                                 |
| Media URLs in the data                    | `db.ts` rewrites `"/media/` to `"${BASE_PATH}/media/` when it builds the database. |

`NEXT_PUBLIC_*` values are inlined at build time, so a build only works at
the base path it was built for. Without the variable the site works at the
root (`npm run dev`, or serving `out/` at `/`).

Examples of `withBase` use: the landing page links and images
(`src/app/page.tsx`), `DemoBanner`'s reset redirect, and `storeUrl()` in
`src/components/dash/session.tsx` (the dashboard's "View store ↗" and the
product editor's "view on store" link, which open a new tab and so need a
plain URL).

## URL map

The real app serves stores on their own hosts (`<slug>.localhost`, rewritten
internally to `/s/[host]/...`) and the dashboard on `app.localhost`
(`/d/...`). The static demo has one store and one origin, so both moved
under path prefixes:

| Real app (`apps/web`)                 | Static demo                                  | Notes                                                     |
| ------------------------------------- | -------------------------------------------- | --------------------------------------------------------- |
| `src/app/home/page.tsx` (landing)     | `/` (`src/app/page.tsx`)                     | Rewritten as the static demo's start page.                |
| `/s/[host]/`                          | `/store/`                                    |                                                           |
| `/s/[host]/products`                  | `/store/products/?category=&q=&sort=&page=`  | Category is a query param as before.                      |
| `/s/[host]/products/[slug]`           | `/store/product/?slug=<slug>[&variant=<id>]` | Query string: new products get a page too.                |
| `/s/[host]/pages/[slug]`              | `/store/pages/<slug>/`                       | Static params from the snapshot; `dynamicParams = false`. |
| `/s/[host]/cart`, `/checkout`         | `/store/cart/`, `/store/checkout/`           |                                                           |
| `/s/[host]/orders/[id]`               | `/store/order/?id=<orderId>`                 | Query string.                                             |
| `/s/[host]/account`, `/account/reset` | `/store/account/` (note only)                | Reset page removed.                                       |
| `/d/login`                            | `/dashboard/login/`                          | One-click login.                                          |
| `/d/signup`                           | removed                                      |                                                           |
| `/d/` (overview)                      | `/dashboard/`                                |                                                           |
| `/d/orders/[id]`                      | `/dashboard/orders/view/?id=<orderId>`       | Query string.                                             |
| `/d/products/[id]`                    | `/dashboard/products/edit/?id=<productId>`   | Query string. `/dashboard/products/new/` unchanged.       |
| `/d/returns`, `/d/returns/[id]`       | `/dashboard/returns/` (note only)            |                                                           |
| `/d/pages`                            | `/dashboard/pages/` (note only)              |                                                           |
| `/d/site`                             | `/dashboard/site/` (note only)               |                                                           |
| `/d/platform`                         | removed                                      |                                                           |

## Query-string detail pages

Each such page is one static file whose client component reads the id with
`useSearchParams()`, then loads the record through `api()`:

| Page                            | `page.tsx`                                       | Client view                      |
| ------------------------------- | ------------------------------------------------ | -------------------------------- |
| `/store/product/?slug=`         | `src/app/store/product/page.tsx`                 | `src/app/store/product/view.tsx` |
| `/store/order/?id=`             | `src/app/store/order/page.tsx`                   | `src/app/store/order/view.tsx`   |
| `/dashboard/orders/view/?id=`   | `src/app/dashboard/(app)/orders/view/page.tsx`   | `OrderDetail`                    |
| `/dashboard/products/edit/?id=` | `src/app/dashboard/(app)/products/edit/page.tsx` | `ProductEditor`                  |

In a static export `useSearchParams()` must sit inside a `<Suspense>`
boundary, which is why these pages (and the product list) wrap the view in
`<Suspense>`. Product pages set `document.title` themselves, since metadata
is fixed at build time.

Link builders that produce these URLs: `ProductGrid`, `CartView`,
`orderPath()` in `src/lib/payment.ts`, the order and product lists, the
overview, and `ProductEditor` after creating a product
(`router.replace('/dashboard/products/edit/?id=…')`).

## Merchant links inside content

Links stored in the data (section buttons, menu items, rich text) are
written as store paths like `/products` or `/pages/about`, as in the real
app. `SafeLink` (`src/components/shop/sections/SafeLink.tsx`) and
`RichText` pass them through `shopPath()` from `src/lib/demo.ts`, which
prefixes `/store` (`/` becomes `/store`). External `http(s)` links open in a
new tab.

`shopPath` does not translate the real app's product URL shape: a stored
link to `/products/<slug>` would become `/store/products/<slug>`, which does
not exist here. The current snapshot contains no such link (only
`/products` and `/pages/about`), and the site editor that could add one is
not in this demo.
