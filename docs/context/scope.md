# What is kept, what is hidden, and why

The owner chose **storefront + dashboard** as the scope: enough to show a
shopper buying and the owner handling the order, without anything that needs
a server. Features that need the API's server side (email, a real payment
gateway, multiple hosts, file storage, background jobs, accounts) are either
simulated or replaced by a note pointing to the full demo.

## Kept (works in the browser)

| Area            | What works                                                                                                                        | How it differs from the full app                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Landing page    | `/`: what it is, links into the store and the dashboard.                                                                          | Written for the static demo.                                                                |
| Storefront      | Home (site layout sections), product list with search, category filter and sort, product pages with options, content pages, cart. | One store only, under `/store`.                                                             |
| Checkout        | Address, state-based GST and shipping, COD or prepaid.                                                                            | Form is prefilled (`demo` prop on `CheckoutForm`, `demo.shopper@example.test`). Guest only. |
| Payment         | Prepaid orders show the test provider's one-click "simulate" payment.                                                             | No Razorpay. Only payable in the tab that placed the order.                                 |
| Order page      | Status, totals, COD confirm button, "see it from the owner's side" link.                                                          | No email; returns section is never shown (`returns: null`).                                 |
| Dashboard login | One button, logs in as the Kadam Footwear owner.                                                                                  | No password, no other accounts.                                                             |
| Overview        | Revenue (24h/7d/30d), 30-day chart, to ship, COD stats, low stock.                                                                | Seeded orders are date-shifted so the chart has data.                                       |
| Orders          | List, filters, search; detail with ship (tracking), deliver, confirm COD, RTO, cancel, refund, resolve attention.                 | Nobody is emailed; refunds are recorded instantly as `processed`.                           |
| Products        | List, create, edit options/variants/prices/stock, images (upload kept in browser), archive.                                       | Images become `data:` URLs in `localStorage`. Digital files cannot be uploaded.             |
| Categories      | Create, edit, delete, image.                                                                                                      |                                                                                             |
| Settings        | Business details, shipping rates, COD, returns defaults, publish/unpublish.                                                       | Payments card cannot connect or disconnect (403).                                           |
| Reset demo      | Banner on every page.                                                                                                             | Demo only.                                                                                  |

## Hidden or removed

| Feature                        | Where it shows in the static demo                                                                                                      | Why                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Returns and exchanges          | `/dashboard/returns/` → `FullDemoNote`. Nav item kept.                                                                                 | Return requests involve shopper accounts, emails, pickups.                                                 |
| Content page editing           | `/dashboard/pages/` → `FullDemoNote`. Pages are still shown on the store.                                                              | Rich-text editor and page saving were cut to keep scope small; content pages are built once at build time. |
| Site editor (themes, sections) | `/dashboard/site/` → `FullDemoNote`.                                                                                                   | Large (`SiteEditor`, preview iframe bridge); preview relies on server rendering by host.                   |
| Payment provider settings      | Settings → Payments: `PUT/DELETE /admin/payments` answer 403 with the full-demo message. The snapshot's mock provider stays connected. | Razorpay keys and webhooks need a server.                                                                  |
| Digital download files         | Product editor asset upload/delete answer 403.                                                                                         | File storage and signed downloads need a server.                                                           |
| Shopper accounts               | `/store/account/` note; `GET /store/auth/me` is always 401.                                                                            | Login, password reset and emails need a server.                                                            |
| Emails                         | None are sent. Checkout hints say so; some dashboard copy still says otherwise (see [known-issues.md](known-issues.md)).               | No server.                                                                                                 |
| Signup / creating stores       | Removed (`/d/signup`, `SignupForm`). `CreateStore` code on the overview is unreachable.                                                | Single fixed store.                                                                                        |
| Platform admin                 | Removed (`/d/platform`).                                                                                                               | Multi-tenant admin.                                                                                        |
| Other seeded stores and staff  | Not in the snapshot (only Kadam Footwear).                                                                                             | Simpler data, one origin.                                                                                  |
| Store switcher                 | Still rendered with one option; switching would call a missing route.                                                                  | Single store.                                                                                              |

The landing page's "Only in the full demo" card and `FullDemoNote`'s text
(`src/components/demo/FullDemoNote.tsx`) state this to visitors.

## Files removed from the real app

From `git diff c726b79 HEAD` (the import commit vs the conversion):

- Routes: everything under `src/app/d/` and `src/app/s/` (moved or dropped
  as in [routing.md](routing.md)), `src/app/api/[...path]/route.ts`,
  `src/app/home/` (became `src/app/page.tsx`).
- Components: `dash/ReturnDetail.tsx`, `dash/RichTextEditor.tsx`,
  `dash/SignupForm.tsx`, `dash/site/*` (`SiteEditor`, `PreviewPane`,
  `SectionSettings`, `ThemeSettings`, `fields`), `shop/AccountView.tsx`,
  `shop/PreviewBar.tsx`, `shop/PreviewBridge.tsx`,
  `shop/ResetPasswordForm.tsx`.
- Lib: `api-server.ts`, `client-ip.ts`, `preview.ts`, `site-editor.ts`,
  `src/proxy.ts`; `demo.ts` rewritten (no server-side `isDemo()`, no seeded
  passwords).
- `.env.example` (no settings are needed except the optional base path).

Added: `src/lib/backend/*`, `src/lib/api-error.ts`, `src/data/demo.json`,
`src/components/demo/FullDemoNote.tsx`, `src/components/shop/StoreShell.tsx`,
`src/components/dash/ImageField.tsx`, the query-string pages, `public/media`,
`scripts/*`, the Pages workflow.
