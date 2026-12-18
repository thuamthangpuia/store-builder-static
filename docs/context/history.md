# History and decisions

## Why it exists

Built in **November 2026**. The owner wanted a **short, server-less demo**
of Store Builder that anyone can open from a link, runnable on **GitHub
Pages**, separate from the full demo with its integrations (API, database,
emails, Razorpay, accounts).

## Where it came from

| Step                | Detail                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| Source              | `apps/web` of the real project, `D:\projects\node-express-ts-boilerplate\store-builder`, `main` at `6d721a3`. |
| Import              | Commit `c726b79` here: "Import the Store Builder web app (apps/web at store-builder main 6d721a3)".           |
| Conversion          | Commit `fc0c4f6`: "Turn the web app into a static, in-browser demo for GitHub Pages".                         |
| Upstream since then | As of these docs, the real project's later commits did not touch `apps/web` or `apps/api`.                    |

## The three projects

- **Real project** — the product itself. Not changed by this work.
- **Full demo** — `D:\projects\store-builder-demo`, pushed to the owner's
  **private** GitHub repo. Has everything, needs servers.
- **This static demo** — `D:\projects\store-builder-static`, its own git
  repo, pushed to the owner's **public** GitHub repo
  (`thuamthangpuia/store-builder-static`) since Dec 18, 2026. Public because
  GitHub Pages on a private repo needs a paid plan. The owner handles the
  Pages settings.

## Decisions

| Decision                                            | Reason                                                                              |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Scope: storefront + dashboard                       | Shows the core loop (shopper buys, owner handles the order) without a server.       |
| Keep the real app, swap `api()`                     | Least code changed; components stay close to upstream so syncing is possible.       |
| Answer calls in the browser from a snapshot         | No hosting cost, no backend, works on Pages.                                        |
| `localStorage` per browser                          | Visitors can change things and see the effect; nothing is shared or sent.           |
| Date shifting                                       | Seeded orders always look recent, so the overview chart has data.                   |
| Query-string detail pages                           | Static export cannot make pages for products/orders created in the browser.         |
| "Available in the full demo" notes                  | Returns, site editor, content page editing, payments setup, accounts need a server. |
| One-click owner login                               | No passwords in a public static site.                                               |
| Code style: smallest change that works ("ponytail") | Less to maintain and easier to diff against upstream.                               |

## How it was verified

In headless Edge, with the site built and served under the base path
`/store-builder-demo`: a full checkout → the order appears in the dashboard →
an order status change → a price edit is reflected on the store → Reset demo
puts everything back. Served on port **3500** for these checks.

The GitHub Actions workflow itself has not run yet (no GitHub repo), so the
Linux build and `flatten-segments.mjs` on Linux are untested.

## Working rules for this repo

- The owner's own servers use ports **3000** and **4000**. Never start, stop
  or reuse them. Use 3500 to serve the built site for checks (`npm run dev`
  uses 3200).
- Don't push; there is no remote, and the owner manages repos.
- Keep changes small ("ponytail").

## Known rough edges at the time of writing

Listed in [known-issues.md](known-issues.md).
