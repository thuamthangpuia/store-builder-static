# The in-browser fake backend

The real web app talks to the Express API over HTTP. Here there is no
server, so the same calls are answered in the browser. The pages and
components did not have to change much: they still call `api(path, opts)`.

Files:

| File                         | Role                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `src/lib/api.ts`             | `api()` keeps the real app's signature but calls `handle()` instead of `fetch`.     |
| `src/lib/api-error.ts`       | `ApiError(status, message, details)`, thrown by handlers like an HTTP error.        |
| `src/lib/backend/db.ts`      | The database: types, load from `localStorage` or the snapshot, save, reset.         |
| `src/lib/backend/routes.ts`  | The route table and every handler, ported from `apps/api` routes.                   |
| `src/lib/backend/schemas.ts` | zod request schemas copied from the API, so bad input fails with the same messages. |

## Request flow

```
component ── api(path, {method, body, form}) ──▶ handle(method, url, body, form)
                                                    │
                    split path / query string ◀─────┘
                    POST /admin/uploads/images?  ── yes ─▶ imageDataUrl(form)  (no db write)
                    find first route whose method and regex match
                    db = loadDb()            (fresh copy from localStorage, or the snapshot)
                    expireStale(db)          (release unpaid orders past their window)
                    result = handler(db, req, params)
                    saveDb(db) if method ≠ GET or something expired
                    return structuredClone(result)
```

Details worth knowing:

- **Method default.** `api()` uses `POST` when a body or form is passed,
  else `GET`, unless `method` is given.
- **JSON round trip.** The body is passed through
  `JSON.parse(JSON.stringify(...))`, and the result is `structuredClone`d, so
  callers never share objects with the database, as over a network.
- **Errors.** Handlers throw `ApiError`. Validation failures are 400
  `"Invalid request"` with `details: [{ path, message }]`; `errorText()` in
  `api.ts` turns the first one into `field: message`.
- **Atomic per call.** Each call loads its own copy of the database. If a
  handler throws halfway, the half-done changes are simply not saved.
- **No match** answers 404 `"Not found"`. Anything the UI calls that is not
  in the table therefore fails with 404 (for example
  `/auth/staff/switch-store`, `/auth/staff/stores`, returns endpoints).
- **Auth.** Dashboard routes are wrapped in `admin()`, which calls `me()`;
  that throws 401 when `db.loggedIn` is false. `DashShell` redirects to
  `/dashboard/login` on 401. Login is one click: `POST /auth/staff/login`
  sets `loggedIn = true` without checking anything.
- **Access tokens.** Checkout returns `accessToken: 'demo'`; shopper order
  routes do not check it.
- **`FULL_DEMO`.** A few routes answer 403 with "This needs a server, so it
  is only in the full demo." The UI shows that message as an error toast or
  alert.

## Route table

All in `routes` in `src/lib/backend/routes.ts`, matched top to bottom.

### Storefront

| Method | Path                                        | Handler / behaviour                                                                                              |
| ------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | `/store`                                    | `storeInfo`: name, currency, `acceptingOrders`, COD, theme, categories, published pages.                         |
| GET    | `/store/layout/:template`                   | `storeLayout` for `home`, `product`, `list`, `page`, `header`, `footer`; fills product grids and category lists. |
| GET    | `/store/products`                           | `storeProducts`: active products, `category`, `q`, `featured`, `sort=title`, `page`, `limit` (max 48).           |
| GET    | `/store/products/:slug`                     | `storeProduct`: active product with variants, return policy summary, COD flag, shipping summary, related.        |
| GET    | `/store/pages/:slug`                        | A published content page.                                                                                        |
| GET    | `/store/cart`                               | `cartView`.                                                                                                      |
| POST   | `/store/cart/items`                         | Add a variant (`cartLine`); stock and 99-per-line, 50-line caps.                                                 |
| PATCH  | `/store/cart/items/:variantId`              | Set quantity (`cartQuantity`); 0 removes.                                                                        |
| DELETE | `/store/cart/items/:variantId`              | Remove a line.                                                                                                   |
| POST   | `/store/checkout/quote`                     | Totals and COD availability for a state (`quoteSchema`).                                                         |
| POST   | `/store/checkout`                           | `checkout`: creates the order, reserves stock, empties the cart (`checkoutSchema`).                              |
| POST   | `/store/checkout/:orderId/simulate-payment` | `simulatePayment`: marks the `created` mock payment captured and the order `paid`.                               |
| GET    | `/store/orders/:orderId`                    | `shopperOrder`: the shopper's view of an order (returns always `null`).                                          |
| POST   | `/store/orders/:orderId/confirm`            | `confirmCod`: shopper confirms a COD order.                                                                      |
| GET    | `/store/auth/me`                            | Always 401, so checkout runs as a guest.                                                                         |

### Dashboard

| Method       | Path                                 | Handler / behaviour                                                                                                  |
| ------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| GET          | `/auth/staff/me`                     | `me`: the one owner and the one store, or 401.                                                                       |
| POST         | `/auth/staff/login`                  | Sets `loggedIn = true`, returns `me`.                                                                                |
| POST         | `/auth/staff/logout`                 | Sets `loggedIn = false`.                                                                                             |
| GET          | `/admin/summary`                     | `summary`: 24h/7d/30d revenue, daily chart (days in IST), to ship, COD stats, low stock, customers.                  |
| GET          | `/admin/settings`                    | `settingsView` (recomputes the checklist).                                                                           |
| PUT          | `/admin/settings`                    | Business details (`settingsInput`); GSTIN must start with the state code.                                            |
| PUT          | `/admin/shipping-rates`              | `shippingRatesInput`, two zones: `same_state`, `rest_of_india`.                                                      |
| PUT          | `/admin/cod`                         | `codSettingsSchema`.                                                                                                 |
| PUT          | `/admin/returns`                     | `storeReturnSettingsSchema`.                                                                                         |
| PUT / DELETE | `/admin/payments`                    | 403 `FULL_DEMO`.                                                                                                     |
| POST         | `/admin/publish`, `/admin/unpublish` | Opens/closes the store; publishing needs a state code.                                                               |
| GET          | `/admin/products`                    | `adminProducts`: `status`, `category` (or `none`), `q`, paging; newest-updated first.                                |
| GET          | `/admin/products/:id`                | The full product record.                                                                                             |
| POST         | `/admin/products`                    | Create (`productInput`), via `saveProduct`.                                                                          |
| PUT          | `/admin/products/:id`                | Update; type (physical/digital) cannot change.                                                                       |
| DELETE       | `/admin/products/:id`                | Archives (status `archived`), does not delete.                                                                       |
| POST         | `/admin/variants/:id/assets`         | 403 `FULL_DEMO` (digital download files).                                                                            |
| DELETE       | `/admin/assets/:id`                  | 403 `FULL_DEMO`.                                                                                                     |
| GET          | `/admin/categories`                  | With `productCount` (non-archived).                                                                                  |
| POST / PUT   | `/admin/categories[/:id]`            | `saveCategory` (`categoryInput`); slug must be unique.                                                               |
| DELETE       | `/admin/categories/:id`              | Removes it and clears `categoryId` on its products.                                                                  |
| GET          | `/admin/orders`                      | `adminOrders`: `status` (`all`, `open` = paid or confirmed, or a status), `attention`, `q` (email, name, `#number`). |
| GET          | `/admin/orders/:id`                  | The full order plus `refundable`.                                                                                    |
| POST         | `/admin/orders/:id/:action`          | `orderAction` — see below.                                                                                           |
| POST         | `/admin/uploads/images`              | Special-cased in `handle()` before the table (it is async): see "Image uploads".                                     |

### Order actions (`orderAction`)

| Action    | Allowed from                                                       | Effect                                                                                                                 |
| --------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `ship`    | `paid`, `confirmed`, `shipped`                                     | Adds a shipment (`shipInput`), status `shipped`. Shipping again adds another shipment.                                 |
| `deliver` | `shipped`                                                          | Status `delivered`. For COD, records a captured `cod` payment and sets `paidAt`.                                       |
| `confirm` | COD `awaiting_confirmation`                                        | Status `confirmed` (same as the shopper's confirm).                                                                    |
| `rto`     | COD `shipped`                                                      | Returned to origin; restocks unless `restock: false`.                                                                  |
| `cancel`  | `pending_payment`, `expired`, `awaiting_confirmation`, `confirmed` | Releases stock, status `cancelled`. Paid prepaid orders must be refunded instead.                                      |
| `refunds` | Any order with `paidAt`                                            | `refundInput`; COD is manual only; amount ≤ what is left; status `partially_refunded` or `refunded`; optional restock. |
| `resolve` | Any                                                                | Clears `needsAttention`.                                                                                               |

## Business rules carried over from the API

- **Money** is in paise (integers). Prices **include GST**: tax per line is
  `round(lineTotal × rate / (10000 + rate))` with `rate` in basis points.
- **Tax split:** if the shipping state equals the store's `stateCode`
  (snapshot: `09`, Uttar Pradesh) the tax is CGST + SGST (half each, CGST
  rounded down), otherwise IGST.
- **Shipping:** zone `same_state` or `rest_of_india`; free when the subtotal
  reaches that zone's `freeAbove`. Only when the cart has a physical item.
- **COD:** store switch, per-product `codAvailable`, physical only,
  `minOrder`/`maxOrder`, optional state list, a fee added to the total. With
  `requireConfirmation` the order starts `awaiting_confirmation` and expires
  after `autoCancelHours`; otherwise it starts `confirmed`.
- **Prepaid:** the order starts `pending_payment` with a **15-minute**
  window (`PAYMENT_WINDOW_MS`) and a `mock` payment in status `created`.
- **Expiry:** `expireStale` runs on every call. Past-window
  `pending_payment` → `expired`; `awaiting_confirmation` → `cancelled`. Both
  release reserved stock. This stands in for the API's expiry job.
- **Stock** is reserved at checkout (variants with `stock: null` are
  untracked) and released by cancel, expiry, RTO and restocking refunds.
- **Order numbers** are `max(1000, existing) + 1`. The customer count goes up
  when a new email places an order.
- **Products:** `saveProduct` follows `apps/api` `catalog/options.ts`:
  unique option names and values, every variant needs one value per option,
  no duplicate combinations, a product without options has exactly one
  variant. Existing variants keep their id when matched by id or by option
  values. Slugs are made unique with `-2`, `-3`…

## Schemas (`schemas.ts`)

Copied from `apps/api/src/modules/...` (header comment). Exported:
`returnPolicySchema`, `storeReturnSettingsSchema`, `codSettingsSchema`,
`MAX_OPTIONS` (3), `productInput` / `ProductInput`, `categoryInput`,
`checkoutSchema`, `quoteSchema`, `cartLine`, `cartQuantity`,
`settingsInput`, `shippingRatesInput`, `shipInput`, `refundInput`,
`rtoInput`. They use `STATE_CODES`, `GSTIN_PATTERN`, `PINCODE_PATTERN` from
`src/lib/india.ts` and `isSafeImageSrc` from `src/lib/rich-text.ts`. When the
API's schemas change, these need the same change by hand.

## The database (`db.ts`)

`Db` holds: `version`, `user`, `settings`, `theme`, `categories`,
`products`, `pages`, `layouts` (six templates), `orders`, `customers`, plus
two demo-only fields: `cart` (the shopper's cart lines) and `loggedIn`.

| Function       | What it does                                                                                                                                                                                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loadDb()`     | In the browser: the saved copy from `localStorage['store-builder-static-demo']` if its `version` equals the snapshot's `exportedAt`; otherwise a fresh copy from the snapshot, date-shifted to now. On the server (build): a clone of `pristineDb()`. Unreadable storage falls back to the snapshot. |
| `saveDb(db)`   | Writes the whole database as JSON. Errors (blocked or full storage) are swallowed, so the change lasts only until reload.                                                                                                                                                                            |
| `pristineDb()` | The snapshot with **no** date shift, cached. Same at build time and before hydration.                                                                                                                                                                                                                |
| `resetDb()`    | Removes the `localStorage` key and calls `sessionStorage.clear()`.                                                                                                                                                                                                                                   |

### Versioning

`version` is the snapshot's `exportedAt`. Regenerating the snapshot changes
it, so every visitor's saved copy is ignored and they start fresh. There is
no migration.

### Date shifting

`fromFixture(shift)` adds `shift` milliseconds to every string in the
snapshot that matches `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$`.
In the browser `shift = Date.now() - Date.parse(fixture.exportedAt)`, so the
seeded orders stay "days ago" and the overview's 30-day chart is never
empty, whenever the demo is opened.

The shift is applied once, when the browser first builds its copy. After
that the saved copy keeps those dates, so they age normally until Reset
demo.

### Base-path image rewriting

The snapshot stores media as `/media/<file>`. `fromFixture` replaces every
`"/media/` in the JSON text with `"${BASE_PATH}/media/`, so images work under
a sub-path such as `/store-builder-demo`. `BASE_PATH` is
`process.env.NEXT_PUBLIC_BASE_PATH`, inlined at build time. A saved copy
already holds the rewritten URLs.

### Image uploads

`POST /admin/uploads/images` (product images, category images) is handled
before the table because it is async. It needs `loggedIn`, accepts JPEG,
PNG, WebP or GIF, scales to at most 1200 px on the long side with a canvas,
and returns a JPEG `data:` URL (quality 0.8). That URL is stored in the
product or category like any other image URL; `isSafeImageSrc` in
`rich-text.ts` was widened to accept `data:image/(jpeg|png|webp);base64,…`.
These URLs go into `localStorage`, which is usually limited to about 5 MB
per origin, so many uploads can fill it (see
[known-issues.md](known-issues.md)).

### Cross-tab behaviour

Every call reads `localStorage` afresh, so a storefront tab and a dashboard
tab see each other's changes on their next request. Nothing listens for the
`storage` event, so an open page does not refresh by itself.

## Build-time rendering: `pristineGet`

`pristineGet(url)` runs a GET handler on a clone of `pristineDb()`, without
touching storage. It is used where content should be in the static HTML:

- `StoreShell` seeds its state with `/store` and `/store/layout/header`, then
  refetches both with `api()` after mount (so dashboard edits to categories
  and settings show after hydration).
- `src/app/store/pages/[slug]/page.tsx` renders content pages fully at build
  time from the snapshot.

Other pages fetch with `useApi()` (`src/components/dash/ui.tsx`) after
mount, so their static HTML is a placeholder.

## Payments in this tab (`src/lib/payment.ts`)

After a prepaid checkout the checkout result is kept in `sessionStorage`
under `pending-payment:<orderId>`. The order page's `PendingPayment` reads it
to show the payment panel with its simulate button. Another tab, or the same
tab after the payment window, has no such entry, so it shows "Waiting for
payment… this demo can only take it there."

## Reset demo

`DemoBanner` (`src/components/demo/DemoBanner.tsx`) is shown on the landing
page, every storefront page (`StoreShell`) and every dashboard page
(`src/app/dashboard/layout.tsx`). Its button calls `resetDb()` and then
`window.location.assign(withBase('/'))`, a full reload of the landing page.
That restores the snapshot (with a new date shift), empties the cart, logs
out and forgets pending payments.
