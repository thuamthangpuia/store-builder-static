# Keeping in step with the real web app

This repo is a **copy** of `apps/web` from the real project
(`D:\projects\node-express-ts-boilerplate\store-builder`), taken at commit
`6d721a3` and imported here as commit `c726b79`. Commit `fc0c4f6` then turned
it into the static demo. Nothing syncs automatically.

## Seeing what changed upstream

In the real project:

```sh
git diff 6d721a3..main -- apps/web apps/api
```

`apps/web` changes are the UI; `apps/api` changes matter where the fake
backend copies API behaviour (`routes.ts`, `schemas.ts`) or where the
snapshot script reads endpoints. After a sync, record the new base commit in
[history.md](history.md) so the next sync knows where to start.

To see what this repo changed from the import, here:

```sh
git diff c726b79 HEAD -- src
```

## Path mapping

| Real project (`apps/web/src/...`)       | Here (`src/...`)                                          |
| --------------------------------------- | --------------------------------------------------------- |
| `app/s/[host]/...`                      | `app/store/...`                                           |
| `app/s/[host]/products/[slug]/page.tsx` | `app/store/product/view.tsx` (query string)               |
| `app/s/[host]/orders/[id]/page.tsx`     | `app/store/order/view.tsx` (query string)                 |
| `app/s/[host]/layout.tsx`               | `app/store/layout.tsx` + `components/shop/StoreShell.tsx` |
| `app/d/...`                             | `app/dashboard/...`                                       |
| `app/d/(app)/orders/[id]/page.tsx`      | `app/dashboard/(app)/orders/view/page.tsx`                |
| `app/d/(app)/products/[id]/page.tsx`    | `app/dashboard/(app)/products/edit/page.tsx`              |
| `app/home/page.tsx`                     | `app/page.tsx` (rewritten)                                |
| `components/**`, `lib/**` (shared)      | Same paths, mostly unchanged                              |

See [routing.md](routing.md) for the full URL map and [scope.md](scope.md)
for files that were removed on purpose.

## Checklist when porting a change

1. **Shared helpers** in `src/lib/` (format, shipping, policies, sections,
   rich-text, validation, chart, contrast, images, india, types) and most
   components can usually be copied over as is. Re-check the small local
   edits: `rich-text.ts` (`data:` image URLs allowed), `RichText.tsx` and
   `SafeLink.tsx` (`shopPath`), the shop section header/footer, cart and grid
   links.
2. **Links.** Replace real-app paths: `/d/...` → `/dashboard/...`, store
   paths → `/store/...` (or `shopPath()` for merchant-entered paths), detail
   pages → `?slug=` / `?id=` forms. Plain `<a>`/`<img>` need `withBase()`;
   `next/link` does not.
3. **New or changed API calls.** Every path a component passes to `api()`
   must exist in the `routes` table in `src/lib/backend/routes.ts`, or it
   404s. Port the handler logic from `apps/api` (cut down to one store, test
   payments), and update `Db` types in `db.ts` if the data shape grew.
4. **Request validation.** If an API zod schema changed, make the same
   change in `src/lib/backend/schemas.ts`.
5. **Server-only code** cannot come over: `server-only`, `next/headers`,
   `connection()`, route handlers, `proxy.ts`, `api-server.ts`. Pages that
   fetched on the server become client components using `useApi()` (or
   `pristineGet()` when content should be in the static HTML).
6. **Dynamic segments** need `generateStaticParams` with every value known at
   build time; otherwise use a query-string page with `useSearchParams()`
   inside `<Suspense>`.
7. **Features needing a server** get a `FullDemoNote` page or a 403
   `FULL_DEMO` route rather than half an implementation.
8. **Seed changes** (new products, fields, orders): regenerate the snapshot
   ([data-snapshot.md](data-snapshot.md)).
9. **Copy** that promises emails or real payments should be adjusted (see
   [known-issues.md](known-issues.md) for the spots already known).
10. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and
    click through: checkout (both payment methods) → order in the dashboard →
    status change → a product edit shown on the store → Reset demo.
