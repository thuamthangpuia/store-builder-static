# The data snapshot

## What is in it

`src/data/demo.json` is a one-off export of the **Kadam Footwear** store from
the real project's seeded database. It is imported by `src/lib/backend/db.ts`
(and directly by `src/app/store/layout.tsx` for the store name and
`src/app/store/pages/[slug]/page.tsx` for the list of pages).

Top-level keys:

| Key          | Contents (current snapshot)                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `exportedAt` | `2026-11-26T12:51:43.752Z`. Doubles as the database `version` and the date-shift origin.                                                                                        |
| `user`       | The owner: `id`, `name`, `email` (`owner@kadam.test`). No password or token.                                                                                                    |
| `settings`   | `/admin/settings` with `domains: []`. Published, state `09` (Uttar Pradesh), COD on (fee ₹49, max ₹6,000, confirmation required, 48 h auto-cancel), mock test payment provider. |
| `theme`      | The site theme from `/store`.                                                                                                                                                   |
| `categories` | 5 categories.                                                                                                                                                                   |
| `products`   | 13 products, all physical and active, full admin records (options, variants, images).                                                                                           |
| `pages`      | 4 published content pages: `about`, `refunds`, `shipping`, `terms`.                                                                                                             |
| `layouts`    | Sections for `home`, `product`, `list`, `page`, `header`, `footer`.                                                                                                             |
| `orders`     | 14 orders in many states (paid, awaiting confirmation, confirmed, expired, shipped, delivered, RTO, partially refunded).                                                        |
| `customers`  | 13.                                                                                                                                                                             |

All `tenantId` fields are dropped. The shoppers in the seed are made up.

`public/media/` holds the images the snapshot refers to: for each,
`<name>.sized.webp` plus the `w160`, `w480`, `w1200` srcset copies the
browser actually loads (`src/lib/images.ts` builds the srcset).

Both `src/data/` and `public/` are in `.prettierignore`; `demo.json` is
written with one-space indent by the script.

## How it was made: `scripts/snapshot.mjs`

The script reads from a **running real API** (the `apps/api` of the real
project, freshly seeded) and writes the fixtures.

Environment:

| Variable           | Required | Default                 | Meaning                                                                                                                |
| ------------------ | -------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `API_URL`          | no       | `http://localhost:4100` | The running API. 4100 on purpose: the owner's own API is on 4000; don't use it.                                        |
| `INTERNAL_API_KEY` | yes      |                         | Must match the API's `INTERNAL_API_KEY` (dev default in `apps/api/.env.example`). Lets the script send `x-store-host`. |
| `STORAGE_DIR`      | yes      |                         | The API's storage folder; images are copied from `STORAGE_DIR/public/<storeId>/`.                                      |
| `OWNER_PASSWORD`   | yes      |                         | The seeded Kadam owner's password (listed in the header of `apps/api/src/db/seed.ts`).                                 |
| `OWNER_EMAIL`      | no       | `owner@kadam.test`      | Seeded owner.                                                                                                          |
| `STORE_HOST`       | no       | `kadam.localhost`       | Storefront host header for the store's public endpoints.                                                               |

What it does:

1. Logs in with `POST /auth/staff/login` (host `app.localhost`) and keeps the
   session cookie in memory only.
2. Reads `/auth/staff/me`, `/admin/settings`, `/store`, `/admin/categories`,
   `/store/products?limit=48` and `/admin/products?limit=100`, then each
   product's full record (`/admin/products/:id`) in **storefront order**
   (newest first) followed by any non-storefront products, each page from
   `/admin/pages`, the six `/store/layout/:template` layouts, every order's
   full record (`/admin/orders/:id`), and the customer count from
   `/admin/summary`.
3. Rewrites media URLs `/api/media/<tenant>/<file>` to `/media/<file>` (the
   base path is added later, in the browser) and drops `tenantId`.
4. Writes `src/data/demo.json`.
5. **Deletes** `public/media/` and copies in every referenced file and its
   `.w*` srcset siblings.

It writes no password, token or cookie.

## Regenerating it

Only needed when the real project's seed or data shapes change. Steps, done
in the real project (`D:\projects\node-express-ts-boilerplate\store-builder`)
unless noted:

1. Make sure the database you are about to reset is not one the owner needs.
   `npm run db:reset` wipes and reseeds the API's database.
2. Start Postgres (`npm run db:up`) and run `npm run db:reset`.
3. Start the API on a spare port, not 4000, for example
   `PORT=4100 npm run dev:api` (keep whatever other settings the API's
   `.env` needs).
4. From this repo:

   ```sh
   API_URL=http://localhost:4100 \
   INTERNAL_API_KEY=<the API's INTERNAL_API_KEY> \
   STORAGE_DIR=<path to the API's storage dir> \
   OWNER_PASSWORD=<seeded Kadam owner password> \
     node scripts/snapshot.mjs
   ```

5. Run `npm run typecheck` (the `Db` types in `db.ts` describe the snapshot;
   new or renamed fields need updating there and in `routes.ts`), then
   `npm run build` and click through the demo.
6. Commit `src/data/demo.json` and `public/media/` together.

Effect on visitors: `exportedAt` changes, so every browser's saved copy is
ignored on the next visit and they start from the new snapshot.

The script was written against the real API at `6d721a3`. If the API's
routes or response shapes change, the script and the fake backend's
handlers both need checking.
