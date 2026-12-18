# Store Builder static demo — context

This folder explains the repository for someone (or an AI session) who has
never seen it: what it is, how it works, where things live, why it is built
this way, and what is still rough. The top-level [README](../../README.md) is
the short user-facing version; these pages go deeper.

## What this is

A server-less copy of the **Store Builder** web app that runs entirely in the
browser and can be hosted on GitHub Pages (or any static file host).

- It is the real Store Builder Next.js web app (`apps/web` of the main
  project), built with `output: 'export'` into plain HTML/JS/CSS in `out/`.
- There is no API, database or email. Every API call the pages make is
  answered **in the browser** by a small fake backend
  (`src/lib/backend/`), working on a snapshot of the seeded **Kadam Footwear**
  store (`src/data/demo.json`). Changes are saved in `localStorage` under the
  key `store-builder-static-demo`.
- Scope: the storefront (browse, cart, checkout, order page) and the store
  owner dashboard (overview, orders, products, categories, settings). Things
  that need a server show an "available in the full demo" note.

## Relationship to the other projects

| Project       | Where                                                   | What it is                                                                                                                              |
| ------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Real project  | `D:\projects\node-express-ts-boilerplate\store-builder` | The product: `apps/api` (Express, Postgres) and `apps/web` (Next.js). This repo was made from its `apps/web` at commit `6d721a3`.       |
| Full demo     | `D:\projects\store-builder-demo`                        | The complete demo with the API and integrations (emails, payments, accounts). Lives in the owner's private GitHub repo.                 |
| **This repo** | `D:\projects\store-builder-static`                      | The short static demo. Own git repo, pushed to the public github.com/thuamthangpuia/store-builder-static (Pages on private repos is paid). |

The static demo does not import code from the real project at run time. It
is a copy; keeping it in step is a manual job, described in
[syncing.md](syncing.md).

## Start here (reading order)

1. This page, then [history.md](history.md) for why it exists and what was
   decided.
2. [scope.md](scope.md) — what works, what is hidden, and why.
3. [fake-backend.md](fake-backend.md) — how `api()` calls are answered, the
   route table, the `localStorage` database, date shifting, reset.
4. [routing.md](routing.md) — static export, base path, query-string detail
   pages, link helpers.
5. [data-snapshot.md](data-snapshot.md) — `src/data/demo.json`,
   `public/media`, and how to regenerate them from the real project.
6. [build-and-deploy.md](build-and-deploy.md) — build quirks
   (`flatten-segments.mjs`) and the GitHub Pages workflow.
7. [syncing.md](syncing.md) — bringing changes over from the real web app.
8. [known-issues.md](known-issues.md) — rough edges and things that look
   wrong.

Key files to open first: `src/lib/api.ts`, `src/lib/backend/db.ts`,
`src/lib/backend/routes.ts`, `src/lib/demo.ts`, `next.config.ts`.

## Repo map

Top level:

| Path                             | What                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `next.config.ts`                 | Static export, `basePath` from `NEXT_PUBLIC_BASE_PATH`, `trailingSlash: true`.             |
| `package.json`                   | Scripts (`dev`, `build`, `typecheck`, `lint`, `format`, `test`). Next 16, React 19, zod 4. |
| `tsconfig.json`                  | Strict TS, `@/*` → `src/*`, JSON imports on.                                               |
| `.prettierrc`, `.prettierignore` | Prettier settings; `public/`, `src/data/`, lockfile and build output are not checked.      |
| `.gitattributes`                 | `* text=auto eol=lf`.                                                                      |
| `README.md`                      | Short user-facing README with screenshots.                                                 |
| `docs/screenshots/`              | Screenshots used by the README.                                                            |
| `docs/context/`                  | These docs.                                                                                |

`src/`:

| Folder                                                | What lives there                                                                                                                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                            | Next.js App Router. `layout.tsx` (root), `page.tsx` (landing page), `not-found.tsx` (exported as `404.html`), `globals.css`, `icon.svg`.                                                                                          |
| `src/app/store/`                                      | Storefront under `/store`. `layout.tsx` wraps everything in `StoreShell`. `page.tsx` is the home page.                                                                                                                            |
| `src/app/store/products/(list)/`                      | Product list and category pages (`/store/products/?category=&q=&sort=&page=`). Route group so `loading.tsx` applies only here.                                                                                                    |
| `src/app/store/product/`                              | Product page, `/store/product/?slug=…` (`page.tsx` = Suspense wrapper, `view.tsx` = client view).                                                                                                                                 |
| `src/app/store/pages/[slug]/`                         | Content pages (About, Shipping…), built once per published page in the snapshot.                                                                                                                                                  |
| `src/app/store/cart/`                                 | Cart page.                                                                                                                                                                                                                        |
| `src/app/store/checkout/`                             | Checkout (`page.tsx` + `view.tsx`; passes `demo` to prefill sample details).                                                                                                                                                      |
| `src/app/store/order/`                                | Order confirmation / status page, `/store/order/?id=…`.                                                                                                                                                                           |
| `src/app/store/account/`                              | "Accounts are in the full demo" note.                                                                                                                                                                                             |
| `src/app/dashboard/`                                  | Dashboard root layout (adds the demo banner), `error.tsx`.                                                                                                                                                                        |
| `src/app/dashboard/login/`                            | One-click owner login.                                                                                                                                                                                                            |
| `src/app/dashboard/(app)/`                            | Logged-in dashboard. `layout.tsx` renders `DashShell demo`; `page.tsx` is the overview.                                                                                                                                           |
| `src/app/dashboard/(app)/orders/`                     | Order list; `view/` is the order detail, `/dashboard/orders/view/?id=…`.                                                                                                                                                          |
| `src/app/dashboard/(app)/products/`                   | Product list; `new/` creates; `edit/` is `/dashboard/products/edit/?id=…`.                                                                                                                                                        |
| `src/app/dashboard/(app)/categories/`                 | Categories.                                                                                                                                                                                                                       |
| `src/app/dashboard/(app)/settings/`                   | Store settings (business, payments, shipping, COD, returns, publish).                                                                                                                                                             |
| `src/app/dashboard/(app)/returns/`, `pages/`, `site/` | `FullDemoNote` placeholders for Returns, content Pages and the Site editor.                                                                                                                                                       |
| `src/components/dash/`                                | Dashboard components: `DashShell`, `OrderDetail`, `ProductEditor`, `VariantsEditor`, `ImageField`, `LoginForm`, `SalesChart`, `ReturnPolicyFields`, `session.tsx`, `ui.tsx` (`useApi`, toasts, confirm dialogs).                  |
| `src/components/demo/`                                | Static-demo-only components: `DemoBanner` (with Reset demo) and `FullDemoNote`.                                                                                                                                                   |
| `src/components/shop/`                                | Storefront components: `StoreShell`, cart, checkout, payment panel, buy box, grids, listing, nav, rich text.                                                                                                                      |
| `src/components/shop/sections/`                       | The site-layout sections (hero, product grid, FAQ, header, footer…) and `SafeLink`.                                                                                                                                               |
| `src/data/`                                           | `demo.json`, the data snapshot. Generated; not prettier-checked.                                                                                                                                                                  |
| `src/lib/`                                            | Shared helpers from the real app (format, shipping, policies, sections, rich text, validation, chart, contrast, images, india, types) plus `api.ts`, `api-error.ts`, `payment.ts`, `demo.ts`. `*.test.ts` run with `node --test`. |
| `src/lib/backend/`                                    | The fake backend: `db.ts` (localStorage database), `routes.ts` (route table and handlers), `schemas.ts` (zod schemas copied from the API).                                                                                        |

`scripts/`:

| File                           | What                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `scripts/snapshot.mjs`         | Rebuilds `src/data/demo.json` and `public/media/` from a running real API. See [data-snapshot.md](data-snapshot.md).   |
| `scripts/flatten-segments.mjs` | Runs after `next build`; fixes segment-prefetch file names on Windows. See [build-and-deploy.md](build-and-deploy.md). |

`public/` (copied as is into `out/`):

| Path               | What                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `public/.nojekyll` | Tells GitHub Pages not to run Jekyll (which would hide `_next/`).                                                                |
| `public/landing/`  | Images for the landing page (`*-720.webp`, `*-1200.webp`, `og.jpg`).                                                             |
| `public/media/`    | Product and section photos from the snapshot (`*.sized.webp` plus `w160/w480/w1200` srcset copies). Generated by `snapshot.mjs`. |

`.github/`:

| Path                          | What                                                         |
| ----------------------------- | ------------------------------------------------------------ |
| `.github/workflows/pages.yml` | Builds with the repo name as base path and deploys to Pages. |

## Run, build, deploy

Node 22.13 or later (`engines`). Commands:

| Command             | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `npm install`       | Install.                                                                         |
| `npm run dev`       | Next dev server on port **3200**.                                                |
| `npm run build`     | `next build` (static export to `out/`) then `node scripts/flatten-segments.mjs`. |
| `npm run typecheck` | `tsc --noEmit`.                                                                  |
| `npm run lint`      | `prettier --check .` (formatting only; there is no ESLint).                      |
| `npm run format`    | `prettier --write .`.                                                            |
| `npm test`          | `node --test "src/**/*.test.ts"` (pure helpers in `src/lib`).                    |

Sub-path build, as on GitHub Pages:

```sh
NEXT_PUBLIC_BASE_PATH=/store-builder-demo npm run build
```

Then serve `out/` so that it appears at that path. Checks of the built site
have been done on port **3500**. The owner's own servers use ports **3000**
and **4000**: never start, stop or reuse those.

Deploy: push to `main` of a GitHub repo whose Pages source is "GitHub
Actions". Details in [build-and-deploy.md](build-and-deploy.md).
