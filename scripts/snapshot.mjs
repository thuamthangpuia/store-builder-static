/*
 * Takes the demo data from a running Store Builder API (seeded with
 * `npm run db:reset`) and writes it as fixtures for this static demo:
 * src/data/demo.json and the product photos in public/media.
 *
 *   API_URL=http://localhost:4100 INTERNAL_API_KEY=... STORAGE_DIR=.../storage \
 *     OWNER_PASSWORD=... node scripts/snapshot.mjs
 *
 * Only the Kadam Footwear store is taken. Its owner's seeded demo login is
 * used to read the dashboard data; no password or token is written out.
 */
import fs from 'fs';
import path from 'path';

const API = process.env.API_URL ?? 'http://localhost:4100';
const STORE_HOST = process.env.STORE_HOST ?? 'kadam.localhost';
const EMAIL = process.env.OWNER_EMAIL ?? 'owner@kadam.test';
const PASSWORD = process.env.OWNER_PASSWORD;
const STORAGE_DIR = process.env.STORAGE_DIR;
if (!process.env.INTERNAL_API_KEY || !STORAGE_DIR || !PASSWORD)
  throw new Error('Set INTERNAL_API_KEY, STORAGE_DIR and OWNER_PASSWORD');

const root = path.resolve(import.meta.dirname, '..');
const H = {
  'x-requested-with': 'store-builder',
  'content-type': 'application/json',
};

const login = await fetch(`${API}/auth/staff/login`, {
  method: 'POST',
  headers: { ...H, 'x-store-host': 'app.localhost' },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
if (!login.ok) throw new Error(`Login failed: ${login.status}`);
const cookie = login.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ');

async function get(p, store = false) {
  const headers = store
    ? {
        ...H,
        'x-store-host': STORE_HOST,
        'x-internal-key': process.env.INTERNAL_API_KEY,
      }
    : { ...H, cookie, 'x-store-host': 'app.localhost' };
  const r = await fetch(API + p, { headers });
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.json();
}

const me = await get('/auth/staff/me');
const settings = await get('/admin/settings');
const store = await get('/store', true);
const categories = (await get('/admin/categories')).items;
const storeList = await get('/store/products?limit=48', true);
const adminList = (await get('/admin/products?limit=100')).items;
// Storefront order (newest first) for the storefront's own sorting.
const ids = [
  ...storeList.items.map((p) => p.id),
  ...adminList
    .map((p) => p.id)
    .filter((id) => !storeList.items.some((p) => p.id === id)),
];
const products = [];
for (const id of ids) products.push(await get(`/admin/products/${id}`));
const pages = [];
for (const p of (await get('/admin/pages')).items) {
  pages.push({
    slug: p.slug,
    title: p.title,
    body: p.body,
    content: p.content,
    published: p.published,
    updatedAt: p.updatedAt,
  });
}
const layouts = {};
for (const t of ['home', 'product', 'list', 'page', 'header', 'footer']) {
  const l = await get(`/store/layout/${t}`, true);
  layouts[t] = l.sections;
}
const orders = [];
for (const o of (await get('/admin/orders?limit=100')).items)
  orders.push(await get(`/admin/orders/${o.id}`));
const summary = await get('/admin/summary');

const data = {
  exportedAt: new Date().toISOString(),
  user: { id: me.user.id, name: me.user.name, email: me.user.email },
  settings: { ...settings, domains: [] },
  theme: store.theme,
  categories,
  products,
  pages,
  layouts,
  orders,
  customers: summary.customers,
};

// Media: /api/media/<tenant>/<file> becomes /media/<file> (the base path is
// added in the browser). tenantId fields are dropped.
const media = new Set();
const json = JSON.stringify(
  data,
  (k, v) => (k === 'tenantId' ? undefined : v),
  0
).replace(/\/api\/media\/[0-9a-f-]+\/([A-Za-z0-9._-]+)/g, (_m, file) => {
  media.add(file);
  return `/media/${file}`;
});
fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'src/data/demo.json'),
  JSON.stringify(JSON.parse(json), null, 1) + '\n'
);

const outDir = path.join(root, 'public/media');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const src = path.join(STORAGE_DIR, 'public', store.id);
for (const file of media) {
  // The sized original is only a fallback; the srcset copies are what browsers load.
  const base = file.replace(/\.sized\.[a-z0-9]+$/, '');
  for (const f of fs.readdirSync(src)) {
    if (f === file || (base !== file && f.startsWith(`${base}.w`)))
      fs.copyFileSync(path.join(src, f), path.join(outDir, f));
  }
}
console.log(
  `Wrote src/data/demo.json and ${fs.readdirSync(outDir).length} images`
);
