# Build and deploy

## Build

```sh
npm run build                                   # site at the root
NEXT_PUBLIC_BASE_PATH=/store-builder-demo npm run build   # site under a sub-path
```

`npm run build` is `next build && node scripts/flatten-segments.mjs`. Output
is `out/` (git-ignored). To check it locally, serve `out/` with any static
server so that its contents appear at the base path (checks so far used port
3500; never 3000 or 4000, which are the owner's).

Build-time facts:

- Pages are prerendered. Client pages that need the visitor's data render a
  placeholder and fetch after hydration; `StoreShell` and content pages render
  the untouched snapshot via `pristineGet` (see
  [fake-backend.md](fake-backend.md)).
- `NEXT_PUBLIC_BASE_PATH` is read in `next.config.ts` (`basePath`) and in
  `src/lib/demo.ts` (`BASE_PATH`, inlined into the client bundle). A build is
  tied to one base path.

## Quirk: `scripts/flatten-segments.mjs`

Next 16's static export writes per-segment prefetch files whose names contain
dots, for example:

```
out/dashboard/__next.dashboard.!KGFwcCk.__PAGE__.txt
```

and the browser requests exactly those names during client navigation. When
built **on Windows**, Next 16 writes them as nested folders instead:

```
out/dashboard/__next.dashboard/!KGFwcCk/__PAGE__.txt
```

so every prefetch 404s. The script walks `out/`, and for every directory
whose name starts with `__next.` moves each file inside it to
`<dir>.<relative path joined with dots>` in the parent directory, then
removes the directory. It prints how many files it moved, or nothing.

It is meant to be a no-op where Next already writes the dotted names.
**It has not been tested on Linux**, which is what the GitHub Actions
workflow uses. If prefetches 404 on the deployed site, or the Linux build
already produces some other layout, look here first. A later Next version
may fix the naming and make the script unnecessary.

## GitHub Pages

### One-time setup (owner)

1. Create a **public** GitHub repository and push this repo's `main` to it.
   (Pages for a private repo needs a paid plan; the owner handles repos.)
2. In the repo: **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
3. Push to `main`, or run the workflow by hand (Actions → Deploy to GitHub
   Pages → Run workflow).

The site appears at `https://<user>.github.io/<repository>/`.

### The workflow (`.github/workflows/pages.yml`)

| Part         | Setting                                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Triggers     | `push` to `main`, `workflow_dispatch`.                                                                                                                                                                |
| Permissions  | `contents: read`, `pages: write`, `id-token: write`.                                                                                                                                                  |
| Concurrency  | Group `pages`, cancels an in-progress run.                                                                                                                                                            |
| `build` job  | `ubuntu-latest`; checkout; Node 22 with npm cache; `npm ci`; `npm run build` with `NEXT_PUBLIC_BASE_PATH: /${{ github.event.repository.name }}`; `actions/upload-pages-artifact@v3` with `path: out`. |
| `deploy` job | `actions/deploy-pages@v4` into the `github-pages` environment.                                                                                                                                        |

Notes:

- The base path is the repository name, so the repo can be called anything
  for a project site. It would be wrong for a user site repo
  (`<user>.github.io`, served at the root) or a custom domain; there the
  base path must be empty and the workflow's `env` line would need changing.
- The workflow does not run `typecheck`, `lint` or `test`. Run them locally
  before pushing.
- `public/.nojekyll` ends up at the root of `out/`. It stops Jekyll from
  dropping folders that start with `_` (such as `_next/`) if the site is ever
  published from a branch. With the GitHub Actions source used here, Pages
  publishes the artifact as is, so it is a safeguard rather than a must.
- Unknown paths get `404.html` (from `src/app/not-found.tsx`).
- Everything a visitor does stays in their browser; nothing in the deploy
  holds state.
