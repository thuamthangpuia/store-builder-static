# Store Builder — static demo

A server-less copy of the Store Builder demo that runs entirely in the
browser, made to be hosted on GitHub Pages. It is the real Store Builder web
app (Next.js) built as a static export. The API is replaced by a small fake
backend in the browser that answers the same calls from a snapshot of the
seeded Kadam Footwear store and keeps your changes in `localStorage`. Nothing
is sent anywhere.

![The landing page](docs/screenshots/01-landing.png)

## What you can do

- **Landing page** showing both sides of the counter: place an order as the
  customer, then mark it shipped and delivered as the owner. It is a small
  illustration of its own; its links lead to the real store and dashboard,
  which keep their own orders.
- **Storefront** for Kadam Footwear: home, product list with search, filters
  and sorting, product pages with colours and sizes, content pages (About,
  Shipping…), cart, checkout, and the order confirmation page.
- **Checkout** with a simulated online payment (one click, no card) or cash
  on delivery (confirm the order on the confirmation page).
- **Dashboard** after a one-click login as the store owner: overview,
  products (list, view, edit, create, with image upload kept in the
  browser), categories, orders (list and detail, including the orders you
  place: ship with a tracking number, mark delivered, cancel, refund), and
  settings.
- **Reset demo** in the banner at the top of every page puts all the data
  back and logs you out.

| Store                                            | Dashboard                                              |
| ------------------------------------------------ | ------------------------------------------------------ |
| ![Product page](docs/screenshots/03-product.png) | ![Order detail](docs/screenshots/06-order-shipped.png) |

## Limitations compared with the full demo

The full demo runs the API, Postgres and Redis. This one has no server, so:

- No emails, no real Razorpay payments, and no shopper accounts or login.
- Returns and exchanges, the site editor, content page editing, the
  platform admin, signing up for a new store and payment settings show an
  "available in the full demo" note instead.
- Only the one seeded store, Kadam Footwear.
- Data lives in this browser only. Other browsers and devices see the
  original snapshot, and clearing site data resets it.
- An order waiting for an online payment can only be paid in the tab that
  placed it.
- Product, order and other detail pages use query strings
  (`/store/product/?slug=…`, `/dashboard/orders/view/?id=…`) so that things
  you create in the browser have a page.

## How the fake backend works

`src/lib/api.ts` keeps its usual `api(path, opts)` signature, but instead of
`fetch` it calls `handle()` in `src/lib/backend/routes.ts`: a table of
method + path patterns ported from the API's routes. Each call loads the data
from `localStorage` (or the snapshot in `src/data/demo.json`, with its dates
moved up to today), validates input with the API's zod schemas where they
matter, applies the change and saves it back. Prices, stock, order totals,
shipping, COD limits and refunds follow the same rules as the API.

## Run it

Node 22.13 or later.

```sh
npm install
npm run dev        # http://localhost:3200
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`.

## Build

```sh
npm run build      # writes the static site to out/
```

To serve it from a sub-path, as GitHub Pages does for a project site, set the
base path when building:

```sh
NEXT_PUBLIC_BASE_PATH=/store-builder-static npm run build
```

and serve `out/` at that path with any static file server.

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.
3. Push to `main` (or run the workflow by hand). The workflow in
   `.github/workflows/pages.yml` builds with the repository name as the base
   path and publishes `out/`. The site appears at
   `https://<user>.github.io/<repository>/`.

## Refreshing the snapshot

`scripts/snapshot.mjs` rebuilds `src/data/demo.json` and `public/media` from
a running copy of the full Store Builder API after `npm run db:reset`. See the
comment at the top of the script for the settings it needs. It keeps no
passwords, tokens or personal data: the shoppers in the seed are made up.
