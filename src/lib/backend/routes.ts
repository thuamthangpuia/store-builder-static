/*
 * The API's endpoints that the demo's pages call, answered in the browser
 * from the demo database (./db.ts). Each follows its route in apps/api,
 * cut down to what a single store with test payments needs. Anything else
 * answers 404, and a few things that need a server answer 403 with a note.
 */
import type { z } from 'zod';
import { ApiError } from '@/lib/api-error';
import type { Section, SectionOf } from '@/lib/sections';
import { describePolicy, type ReturnPolicy } from '@/lib/policies';
import type { ProductCard } from '@/lib/types';
import {
  loadDb,
  pristineDb,
  saveDb,
  type Category,
  type Db,
  type Order,
  type Product,
  type Variant,
} from './db';
import * as s from './schemas';

type Req = {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  form?: FormData;
};
type Handler = (db: Db, req: Req, params: string[]) => unknown;

const FULL_DEMO = 'This needs a server, so it is only in the full demo.';
const PAYMENT_WINDOW_MS = 15 * 60 * 1000;
const SOLD = [
  'paid',
  'fulfilled',
  'shipped',
  'delivered',
  'partially_refunded',
];

const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};

function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(
      400,
      'Invalid request',
      result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }))
    );
  }
  return result.data;
}

const now = () => new Date().toISOString();
const id = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
const short = () => id().replace(/-/g, '').slice(0, 14);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function page<T>(items: T[], query: URLSearchParams, limit = 50) {
  const n = Math.min(100, Number(query.get('limit')) || limit);
  const p = Math.max(1, Number(query.get('page')) || 1);
  return {
    items: items.slice((p - 1) * n, p * n),
    total: items.length,
    page: p,
    limit: n,
  };
}

// ------------------------------------------------------------ catalog

const newestFirst = (a: Product, b: Product) =>
  b.createdAt.localeCompare(a.createdAt);

const active = (db: Db) =>
  db.products.filter((p) => p.status === 'active').sort(newestFirst);

const sortedCategories = (db: Db) =>
  [...db.categories].sort(
    (a, b) => a.position - b.position || a.name.localeCompare(b.name)
  );

function findVariant(db: Db, variantId: string) {
  for (const product of db.products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

function productCard(p: Product): ProductCard {
  const vs = p.variants.filter((v) => v.active);
  const cheapest = vs.reduce<Variant | undefined>(
    (min, v) => (!min || v.price < min.price ? v : min),
    undefined
  );
  const image = p.images.find((m) => !m.optionValue) ?? p.images[0];
  const rest = p.images.filter((m) => m !== image);
  const hover = rest.find((m) => !m.optionValue) ?? rest[0];
  const swatchOption = p.options.find((o) => o.values.some((v) => v.swatch));
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    type: p.type,
    price: cheapest?.price ?? 0,
    maxPrice: vs.reduce((max, v) => Math.max(max, v.price), 0),
    compareAtPrice: cheapest?.compareAtPrice ?? null,
    inStock: vs.some((v) => v.stock === null || v.stock > 0),
    image: image ? { url: image.url, alt: image.alt } : null,
    hoverImage: hover ? { url: hover.url, alt: hover.alt } : null,
    swatches: (swatchOption?.values ?? [])
      .filter((v) => v.swatch)
      .slice(0, 8)
      .map((v) => ({ value: v.value, swatch: v.swatch! })),
  };
}

function storeInfo(db: Db) {
  const st = db.settings;
  return {
    id: st.id,
    name: st.name,
    slug: st.slug,
    hostname: `${st.slug}.demo`,
    currency: st.currency,
    published: st.published,
    acceptingOrders: st.published && (Boolean(st.payment) || st.cod.enabled),
    paymentProvider: st.payment ? 'mock' : null,
    cod: { enabled: st.cod.enabled, fee: st.cod.fee },
    stateCode: st.stateCode,
    supportEmail: st.supportEmail,
    supportPhone: st.supportPhone,
    theme: db.theme,
    themeVersion: 1,
    categories: sortedCategories(db).map(({ id, name, slug }) => ({
      id,
      name,
      slug,
    })),
    pages: db.pages
      .filter((p) => p.published)
      .sort((a, b) => a.title.localeCompare(b.title))
      .map(({ slug, title }) => ({ slug, title })),
  };
}

const TEMPLATES = ['home', 'product', 'list', 'page', 'header', 'footer'];

function storeLayout(db: Db, template: keyof Db['layouts']) {
  const sections = db.layouts[template];
  const header = db.layouts.header[0] as SectionOf<'header'>;
  const footer = db.layouts.footer[0] as SectionOf<'footer'>;
  const cats = sortedCategories(db).map(({ id, name, slug, imageUrl }) => ({
    id,
    name,
    slug,
    imageUrl,
  }));
  const products: Record<string, ProductCard[]> = {};
  const categories: Record<string, typeof cats> = {};
  const all: Section[] =
    template === 'header' || template === 'footer'
      ? sections
      : [...sections, header, footer];
  for (const sec of all) {
    if (sec.type === 'product_grid') {
      const { source, categoryId, limit } = sec.settings;
      products[sec.id] = active(db)
        .filter(
          (p) =>
            (source !== 'featured' || p.featured) &&
            (source !== 'category' || p.categoryId === categoryId)
        )
        .slice(0, limit)
        .map(productCard);
    } else if (sec.type === 'category_list') {
      const ids = sec.settings.categoryIds;
      categories[sec.id] =
        ids.length === 0
          ? cats
          : ids.flatMap((id) => cats.filter((c) => c.id === id));
    } else if (sec.type === 'header' && sec.settings.autoCategories) {
      categories[sec.id] = cats.slice(0, 6);
    }
  }
  return {
    template,
    preview: false,
    sections,
    header,
    footer,
    theme: db.theme,
    themeVersion: 1,
    data: { products, categories },
    dropped: 0,
  };
}

function storeProducts(db: Db, query: URLSearchParams) {
  const q = (query.get('q') ?? '').trim().toLowerCase();
  const slug = query.get('category');
  let category: { id: string; name: string; slug: string } | undefined;
  if (slug) {
    const c = db.categories.find((c) => c.slug === slug);
    if (!c) fail(404, 'Category not found');
    category = { id: c!.id, name: c!.name, slug: c!.slug };
  }
  let rows = active(db).filter(
    (p) =>
      (!category || p.categoryId === category.id) &&
      (!query.get('featured') || p.featured) &&
      (!q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q))
  );
  if (query.get('sort') === 'title')
    rows = rows.sort((a, b) => a.title.localeCompare(b.title));
  const limit = Math.min(48, Number(query.get('limit')) || 24);
  const { items, total, page: p } = page(rows, query, limit);
  return { items: items.map(productCard), total, page: p, limit, category };
}

function effectivePolicy(db: Db, p: Product): ReturnPolicy {
  if (p.returnPolicy) return p.returnPolicy;
  const { assumeDeliveredAfterDays: _days, ...policy } = db.settings.returns;
  return policy;
}

function shippingSummary(db: Db) {
  const rates = db.settings.shippingRates;
  const zones = ['same_state', 'rest_of_india'].map(
    (z) => rates.find((r) => r.zone === z) ?? { rate: 0, freeAbove: null }
  );
  const paid = zones.filter((z) => z.rate > 0);
  const freeAbove = paid.every((z) => z.freeAbove !== null)
    ? Math.max(0, ...paid.map((z) => z.freeAbove!))
    : null;
  const local = zones[0]!;
  return {
    min: Math.min(...zones.map((z) => z.rate)),
    max: Math.max(...zones.map((z) => z.rate)),
    freeAbove: paid.length > 0 ? freeAbove : null,
    localFreeAbove:
      local.rate > 0 &&
      local.freeAbove !== null &&
      (freeAbove === null || local.freeAbove < freeAbove)
        ? local.freeAbove
        : null,
    state: db.settings.stateCode,
  };
}

function storeProduct(db: Db, slug: string) {
  const p = db.products.find((p) => p.slug === slug && p.status === 'active');
  if (!p) return fail(404, 'Product not found');
  const category = db.categories.find((c) => c.id === p.categoryId);
  const policy = effectivePolicy(db, p);
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    type: p.type,
    gstRateBps: p.gstRateBps,
    category: category ? { name: category.name, slug: category.slug } : null,
    options: p.options,
    images: p.images.map(({ url, alt, optionValue }) => ({
      url,
      alt,
      optionValue,
    })),
    returns: { summary: describePolicy(policy), conditions: policy.conditions },
    cod: db.settings.cod.enabled && p.type === 'physical' && p.codAvailable,
    shipping: p.type === 'physical' ? shippingSummary(db) : null,
    related: active(db)
      .filter((r) => r.categoryId && r.categoryId === p.categoryId && r !== p)
      .slice(0, 4)
      .map(productCard),
    variants: p.variants
      .filter((v) => v.active)
      .sort((a, b) => a.position - b.position)
      .map((v) => ({
        id: v.id,
        title: v.title,
        options: v.options,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        inStock: v.stock === null || v.stock > 0,
        lowStock:
          v.stock !== null && v.stock > 0 && v.stock <= 5 ? v.stock : null,
      })),
  };
}

// ------------------------------------------------------------ cart and checkout

function cartView(db: Db) {
  const items = db.cart.flatMap((line) => {
    const found = findVariant(db, line.variantId);
    if (!found) return [];
    const { product, variant } = found;
    return [
      {
        variantId: variant.id,
        productSlug: product.slug,
        title: product.title,
        variantTitle: variant.title === 'Default' ? null : variant.title,
        type: product.type,
        unitPrice: variant.price,
        quantity: line.quantity,
        lineTotal: variant.price * line.quantity,
        image: product.images[0]?.url ?? null,
        available: product.status === 'active' && variant.active,
        stockOk: variant.stock === null || variant.stock >= line.quantity,
        maxQuantity: variant.stock === null ? 99 : Math.min(99, variant.stock),
      },
    ];
  });
  return {
    items,
    subtotal: items.reduce((t, i) => t + i.lineTotal, 0),
    count: items.reduce((t, i) => t + i.quantity, 0),
    needsShipping: items.some((i) => i.type === 'physical'),
  };
}

function cartLines(db: Db) {
  if (db.cart.length === 0) fail(400, 'Your cart is empty');
  return db.cart.map((line) => {
    const found = findVariant(db, line.variantId);
    if (!found || found.product.status !== 'active' || !found.variant.active)
      return fail(409, 'An item in your cart is no longer available');
    return { ...found, quantity: line.quantity };
  });
}

/** Prices include GST (apps/api/src/lib/pricing.ts). */
function price(db: Db, lines: ReturnType<typeof cartLines>, state: string) {
  const priced = lines.map((l) => {
    const lineTotal = l.variant.price * l.quantity;
    const rate = l.product.gstRateBps;
    return {
      lineTotal,
      taxAmount:
        rate > 0 ? Math.round((lineTotal * rate) / (10_000 + rate)) : 0,
    };
  });
  const subtotal = priced.reduce((t, l) => t + l.lineTotal, 0);
  const taxTotal = priced.reduce((t, l) => t + l.taxAmount, 0);
  const intraState = db.settings.stateCode === state;
  let shippingTotal = 0;
  if (lines.some((l) => l.product.type === 'physical')) {
    const zone = intraState ? 'same_state' : 'rest_of_india';
    const r = db.settings.shippingRates.find((r) => r.zone === zone);
    if (r && !(r.freeAbove !== null && subtotal >= r.freeAbove))
      shippingTotal = r.rate;
  }
  const cgst = intraState ? Math.floor(taxTotal / 2) : 0;
  return {
    lines: priced,
    subtotal,
    shippingTotal,
    taxTotal,
    cgst,
    sgst: intraState ? taxTotal - cgst : 0,
    igst: intraState ? 0 : taxTotal,
    total: subtotal + shippingTotal,
    intraState,
  };
}

function codCheck(
  db: Db,
  lines: ReturnType<typeof cartLines>,
  value: number,
  state: string
): { available: boolean; fee: number; reason?: string } {
  const c = db.settings.cod;
  const no = (reason: string) => ({ available: false, fee: c.fee, reason });
  if (!c.enabled) return no('This store does not offer cash on delivery');
  const blocked = lines.find(
    (l) => l.product.type !== 'physical' || !l.product.codAvailable
  );
  if (blocked)
    return no(`Cash on delivery isn't available for ${blocked.product.title}`);
  if (c.minOrder !== null && value < c.minOrder)
    return no('Cash on delivery needs a larger order');
  if (c.maxOrder !== null && value > c.maxOrder)
    return no('This order is above the cash on delivery limit');
  if (c.states && !c.states.includes(state))
    return no("Cash on delivery isn't available in your state");
  return { available: true, fee: c.fee };
}

function findOrder(db: Db, orderId: string) {
  return (
    db.orders.find((o) => o.id === orderId) ?? fail(404, 'Order not found')
  );
}

function releaseStock(db: Db, o: Order) {
  for (const item of o.items) {
    if (!item.stockReserved) continue;
    const v = item.variantId && findVariant(db, item.variantId)?.variant;
    if (v && v.stock !== null) v.stock += item.quantity;
    item.stockReserved = false;
  }
}

function checkout(db: Db, req: Req) {
  if (!db.settings.published) fail(409, 'This store is not taking orders yet');
  const input = parse(s.checkoutSchema, req.body);
  const lines = cartLines(db);
  const needsShipping = lines.some((l) => l.product.type === 'physical');
  if (needsShipping && !input.shippingAddress)
    fail(400, 'A shipping address is required');
  const placeOfSupply = input.shippingAddress?.stateCode ?? input.stateCode;
  const pricing = price(db, lines, placeOfSupply);
  const cod = input.paymentMethod === 'cod';
  let status = 'pending_payment';
  let codFee = 0;
  let expiresAt: string | null = new Date(
    Date.now() + PAYMENT_WINDOW_MS
  ).toISOString();
  if (cod) {
    const check = codCheck(db, lines, pricing.total, placeOfSupply);
    if (!check.available) fail(400, check.reason!);
    codFee = check.fee;
    if (db.settings.cod.requireConfirmation) {
      status = 'awaiting_confirmation';
      expiresAt = new Date(
        Date.now() + db.settings.cod.autoCancelHours * 3_600_000
      ).toISOString();
    } else {
      status = 'confirmed';
      expiresAt = null;
    }
  }
  for (const l of lines) {
    if (l.variant.stock !== null && l.variant.stock < l.quantity)
      fail(409, `Not enough stock for ${l.product.title}`);
  }
  if (!db.orders.some((o) => o.email === input.email)) db.customers += 1;

  const orderId = id();
  const at = now();
  const order: Order = {
    id: orderId,
    number: Math.max(1000, ...db.orders.map((o) => o.number)) + 1,
    customerId: null,
    email: input.email,
    phone: input.phone ?? input.shippingAddress?.phone ?? null,
    customerName: input.name,
    status,
    paymentMethod: cod ? 'cod' : 'prepaid',
    codFee,
    needsAttention: false,
    attentionReason: null,
    currency: 'INR',
    subtotal: pricing.subtotal,
    shippingTotal: pricing.shippingTotal,
    taxTotal: pricing.taxTotal,
    cgst: pricing.cgst,
    sgst: pricing.sgst,
    igst: pricing.igst,
    total: pricing.total + codFee,
    refundedTotal: 0,
    placeOfSupply,
    shippingAddress: needsShipping
      ? (input.shippingAddress as Record<string, string>)
      : null,
    expiresAt,
    paidAt: null,
    shippedAt: null,
    deliveredAt: null,
    cancelledAt: null,
    confirmedAt: status === 'confirmed' ? at : null,
    rtoAt: null,
    createdAt: at,
    updatedAt: at,
    returns: [],
    items: lines.map((l, i) => {
      const tracked = l.variant.stock !== null;
      if (tracked) l.variant.stock! -= l.quantity;
      return {
        id: id(),
        orderId,
        variantId: l.variant.id,
        productType: l.product.type,
        title:
          l.variant.title === 'Default'
            ? l.product.title
            : `${l.product.title} - ${l.variant.title}`,
        sku: l.variant.sku,
        hsnCode: l.product.hsnCode,
        unitPrice: l.variant.price,
        quantity: l.quantity,
        gstRateBps: l.product.gstRateBps,
        taxAmount: pricing.lines[i]!.taxAmount,
        lineTotal: pricing.lines[i]!.lineTotal,
        stockReserved: tracked,
        returnPolicy: effectivePolicy(db, l.product),
      };
    }),
    payments: [],
    refunds: [],
    shipments: [],
    downloads: [],
  };
  const providerOrderId = `order_demo_${short()}`;
  if (!cod) {
    order.payments.push({
      id: id(),
      orderId,
      provider: 'mock',
      providerOrderId,
      providerPaymentId: null,
      status: 'created',
      amount: order.total,
      createdAt: at,
      updatedAt: at,
    });
  }
  db.orders.unshift(order);
  db.cart = [];
  return {
    order: {
      id: order.id,
      number: order.number,
      status: order.status,
      total: order.total,
      currency: order.currency,
      expiresAt: order.expiresAt,
    },
    accessToken: 'demo',
    paymentMethod: order.paymentMethod,
    payment: cod
      ? null
      : {
          provider: 'mock',
          keyId: 'mock_key',
          testMode: true,
          providerOrderId,
          amount: order.total,
          currency: order.currency,
          storeName: db.settings.name,
          prefill: {
            name: input.name,
            email: input.email,
            contact: order.phone ?? undefined,
          },
        },
  };
}

function simulatePayment(db: Db, orderId: string) {
  const o = findOrder(db, orderId);
  const payment = o.payments.find((p) => p.status === 'created');
  if (o.status !== 'pending_payment' || !payment)
    fail(409, `This order is ${o.status.replace(/_/g, ' ')}`);
  const at = now();
  Object.assign(payment!, {
    status: 'captured',
    providerPaymentId: `pay_demo_${short()}`,
    updatedAt: at,
  });
  Object.assign(o, {
    status: 'paid',
    paidAt: at,
    expiresAt: null,
    updatedAt: at,
  });
  return { orderId: o.id, accessToken: 'demo' };
}

function shopperOrder(o: Order) {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    email: o.email,
    customerName: o.customerName,
    currency: o.currency,
    subtotal: o.subtotal,
    shippingTotal: o.shippingTotal,
    taxTotal: o.taxTotal,
    cgst: o.cgst,
    sgst: o.sgst,
    igst: o.igst,
    total: o.total,
    refundedTotal: o.refundedTotal,
    paymentMethod: o.paymentMethod,
    codFee: o.codFee,
    shippingAddress: o.shippingAddress,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    confirmedAt: o.confirmedAt,
    shippedAt: o.shippedAt,
    deliveredAt: o.deliveredAt,
    expiresAt: o.expiresAt,
    // Return requests are in the full demo only.
    returns: null,
    items: o.items.map((i) => ({
      id: i.id,
      title: i.title,
      productType: i.productType,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      gstRateBps: i.gstRateBps,
    })),
    shipments: o.shipments.map((sh) => ({
      exchange: sh.returnRequestId !== null,
      carrier: sh.carrier,
      trackingNumber: sh.trackingNumber,
      trackingUrl: sh.trackingUrl,
      shippedAt: sh.shippedAt,
    })),
    downloads: [],
  };
}

function confirmCod(o: Order) {
  if (o.paymentMethod !== 'cod')
    fail(409, 'Only cash on delivery orders need confirming');
  if (o.status !== 'awaiting_confirmation') {
    if (o.confirmedAt) return o;
    fail(
      409,
      `This order is ${o.status.replace(/_/g, ' ')} and can't be confirmed`
    );
  }
  Object.assign(o, {
    status: 'confirmed',
    confirmedAt: now(),
    expiresAt: null,
    updatedAt: now(),
  });
  return o;
}

/** Unpaid orders past their window are released, as the API's expiry job does. */
function expireStale(db: Db): boolean {
  let changed = false;
  for (const o of db.orders) {
    if (!o.expiresAt || Date.parse(o.expiresAt) > Date.now()) continue;
    if (o.status === 'pending_payment') o.status = 'expired';
    else if (o.status === 'awaiting_confirmation') {
      o.status = 'cancelled';
      o.cancelledAt = o.expiresAt;
    } else continue;
    releaseStock(db, o);
    changed = true;
  }
  return changed;
}

// ------------------------------------------------------------ dashboard

function me(db: Db) {
  if (!db.loggedIn) fail(401, 'Not logged in');
  const st = db.settings;
  return {
    user: { ...db.user, isPlatformAdmin: false },
    stores: [
      {
        id: st.id,
        name: st.name,
        slug: st.slug,
        role: 'owner',
        hostname: `${st.slug}.demo`,
      },
    ],
    currentStoreId: st.id,
    role: 'owner',
  };
}

function settingsView(db: Db) {
  const st = db.settings;
  st.checklist = {
    business: Boolean(st.legalName && st.stateCode && st.address),
    payments: Boolean(st.payment) || st.cod.enabled,
  };
  return st;
}

function summary(db: Db) {
  const t = Date.now();
  const since = (days: number) => t - days * 86_400_000;
  const sold = db.orders.filter(
    (o) => [...SOLD, 'refunded'].includes(o.status) && o.paidAt
  );
  const totals = (from: number) => {
    const rows = sold.filter((o) => Date.parse(o.paidAt!) >= from);
    return {
      orders: rows.length,
      revenue: rows.reduce((n, o) => n + o.total - o.refundedTotal, 0),
    };
  };
  const byDay = new Map<
    string,
    { day: string; revenue: number; orders: number }
  >();
  for (const o of sold.filter((o) => Date.parse(o.paidAt!) >= since(30))) {
    // Days in India time, as the API groups them.
    const day = new Date(Date.parse(o.paidAt!) + 330 * 60_000)
      .toISOString()
      .slice(0, 10);
    const row = byDay.get(day) ?? { day, revenue: 0, orders: 0 };
    row.revenue += o.total - o.refundedTotal;
    row.orders += 1;
    byDay.set(day, row);
  }
  const cod = db.orders.filter(
    (o) => o.paymentMethod === 'cod' && Date.parse(o.createdAt) >= since(90)
  );
  const delivered = cod.filter(
    (o) =>
      !['rto', 'cancelled', 'awaiting_confirmation', 'confirmed'].includes(
        o.status
      ) && o.deliveredAt
  ).length;
  const rto = cod.filter((o) => o.status === 'rto').length;
  return {
    last24Hours: totals(since(1)),
    last7Days: totals(since(7)),
    last30Days: totals(since(30)),
    daily: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
    toShip: db.orders.filter((o) => ['paid', 'confirmed'].includes(o.status))
      .length,
    cod: {
      toConfirm: cod.filter((o) => o.status === 'awaiting_confirmation').length,
      toCollect: cod
        .filter((o) => ['confirmed', 'shipped'].includes(o.status))
        .reduce((n, o) => n + o.total, 0),
      rtoRate: delivered + rto > 0 ? rto / (delivered + rto) : null,
    },
    openReturns: 0,
    needsAttention: db.orders.filter((o) => o.needsAttention).length,
    customers: db.customers,
    lowStock: db.products
      .filter((p) => p.status === 'active')
      .flatMap((p) =>
        p.variants
          .filter((v) => v.active && v.stock !== null && v.stock <= 5)
          .map((v) => ({
            productId: p.id,
            title: p.title,
            variant: v.title,
            stock: v.stock!,
          }))
      )
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 10),
  };
}

function adminProducts(db: Db, query: URLSearchParams) {
  const status = query.get('status') ?? 'all';
  const category = query.get('category');
  const q = (query.get('q') ?? '').trim().toLowerCase();
  const rows = [...db.products]
    .filter(
      (p) =>
        (status === 'all' || p.status === status) &&
        (!category ||
          (category === 'none' ? !p.categoryId : p.categoryId === category)) &&
        (!q || p.title.toLowerCase().includes(q) || p.slug.includes(q))
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const result = page(rows, query);
  return {
    ...result,
    items: result.items.map((p) => {
      const vs = p.variants.filter((v) => v.active);
      const tracked = vs.filter((v) => v.stock !== null);
      const c = db.categories.find((c) => c.id === p.categoryId);
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        type: p.type,
        status: p.status,
        featured: p.featured,
        variantCount: vs.length,
        minPrice: vs.length ? Math.min(...vs.map((v) => v.price)) : 0,
        stock: tracked.length
          ? tracked.reduce((n, v) => n + (v.stock ?? 0), 0)
          : null,
        image: p.images[0]?.url ?? null,
        category: c ? { id: c.id, name: c.name } : null,
        missingFiles: 0,
        updatedAt: p.updatedAt,
      };
    }),
  };
}

function findProduct(db: Db, productId: string) {
  return (
    db.products.find((p) => p.id === productId) ??
    fail(404, 'Product not found')
  );
}

function uniqueSlug(db: Db, base: string, exceptId?: string) {
  const root = base || 'product';
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const hit = db.products.find((p) => p.slug === candidate);
    if (!hit || hit.id === exceptId) return candidate;
  }
  return fail(409, 'Could not find a free URL for this product');
}

const key = (v: string) => v.trim().toLowerCase();

/** Options, variants and images from the editor (apps/api catalog/options.ts). */
function saveProduct(db: Db, p: Product, input: s.ProductInput) {
  if (input.categoryId && !db.categories.some((c) => c.id === input.categoryId))
    fail(400, 'Category not found');
  const names = new Set<string>();
  for (const o of input.options) {
    if (names.has(key(o.name))) fail(400, `Option "${o.name}" appears twice`);
    names.add(key(o.name));
    const seen = new Set<string>();
    for (const v of o.values) {
      if (seen.has(key(v.value)))
        fail(400, `"${v.value}" appears twice in ${o.name}`);
      seen.add(key(v.value));
    }
  }
  if (input.options.length === 0 && input.variants.length !== 1)
    fail(400, 'Add an option (such as Size) to sell more than one variant');
  const combos = new Set<string>();
  const values = input.variants.map((v) => {
    if (input.options.length === 0) return [];
    if (v.options.length !== input.options.length)
      fail(
        400,
        `Each variant needs a value for ${input.options.map((o) => o.name).join(' and ')}`
      );
    const canonical = v.options.map((value, i) => {
      const match = input.options[i]!.values.find(
        (x) => key(x.value) === key(value)
      );
      return match
        ? match.value
        : fail(400, `"${value}" is not a ${input.options[i]!.name} value`);
    });
    const k = canonical.map(key).join('\u0000');
    if (combos.has(k)) fail(400, `${canonical.join(' / ')} is listed twice`);
    combos.add(k);
    return canonical;
  });

  const at = now();
  Object.assign(p, {
    title: input.title,
    slug: uniqueSlug(db, input.slug ?? (p.slug || slugify(input.title)), p.id),
    description: input.description,
    categoryId: input.categoryId ?? null,
    hsnCode: input.hsnCode ?? null,
    gstRateBps: input.gstRateBps,
    status: input.status,
    featured: input.featured,
    codAvailable: input.codAvailable,
    returnPolicy: input.returnPolicy,
    updatedAt: at,
    options: input.options.map((o) => ({
      name: o.name,
      values: o.values.map((v) =>
        v.swatch ? { value: v.value, swatch: v.swatch } : { value: v.value }
      ),
    })),
  });
  const old = p.variants;
  p.variants = input.variants.map((v, position) => {
    const opts = values[position]!;
    const was =
      old.find((o) => o.id === v.id) ??
      old.find(
        (o) =>
          o.options.map(key).join('\u0000') === opts.map(key).join('\u0000')
      );
    return {
      id: was?.id ?? id(),
      productId: p.id,
      title: opts.length ? opts.join(' / ') : 'Default',
      option1: opts[0] ?? null,
      option2: opts[1] ?? null,
      option3: opts[2] ?? null,
      active: true,
      sku: v.sku ?? null,
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      stock: v.stock ?? null,
      weightGrams: p.type === 'physical' ? (v.weightGrams ?? null) : null,
      position,
      createdAt: was?.createdAt ?? at,
      updatedAt: at,
      options: opts,
      assets: [],
    };
  });
  if (input.images) {
    const known = new Map(
      p.options.flatMap((o) => o.values.map((v) => [key(v.value), v.value]))
    );
    p.images = input.images.map((img, position) => ({
      id: id(),
      productId: p.id,
      url: img.url,
      alt: img.alt,
      optionValue: img.optionValue
        ? (known.get(key(img.optionValue)) ?? null)
        : null,
      position,
      createdAt: at,
    }));
  }
  return p;
}

/** A picked photo, scaled to at most 1200px and kept as a JPEG data: URL. */
async function imageDataUrl(form: FormData | undefined) {
  const file = form?.get('file');
  if (!(file instanceof File)) return fail(400, 'Attach an image as "file"');
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type))
    return fail(400, 'Images must be JPEG, PNG, WebP or GIF');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return {
    url: canvas.toDataURL('image/jpeg', 0.8),
    width: canvas.width,
    height: canvas.height,
  };
}

function adminCategories(db: Db) {
  return {
    items: sortedCategories(db).map((c) => ({
      ...c,
      productCount: db.products.filter(
        (p) => p.categoryId === c.id && p.status !== 'archived'
      ).length,
    })),
  };
}

function saveCategory(db: Db, c: Category | null, body: unknown) {
  const input = parse(s.categoryInput, body);
  const slug = input.slug ?? slugify(input.name);
  const dupe = db.categories.find((x) => x.slug === slug);
  if (dupe && dupe !== c) fail(409, 'A category with that URL already exists');
  const row: Category = c ?? {
    id: id(),
    parentId: null,
    name: '',
    slug: '',
    position: 0,
    imageUrl: null,
    createdAt: now(),
  };
  Object.assign(row, {
    name: input.name,
    slug,
    position: input.position,
    imageUrl: input.imageUrl,
  });
  if (!c) db.categories.push(row);
  return row;
}

function adminOrders(db: Db, query: URLSearchParams) {
  const status = query.get('status') ?? 'all';
  const q = (query.get('q') ?? '').trim().toLowerCase();
  const asNumber = Number(q.replace(/^#/, ''));
  const rows = db.orders
    .filter(
      (o) =>
        (status === 'all' ||
          (status === 'open'
            ? ['paid', 'confirmed'].includes(o.status)
            : o.status === status)) &&
        (!query.get('attention') || o.needsAttention) &&
        (!q ||
          o.email.toLowerCase().includes(q) ||
          (o.customerName ?? '').toLowerCase().includes(q) ||
          (Number.isInteger(asNumber) && asNumber === o.number))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const result = page(rows, query);
  return {
    ...result,
    items: result.items.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      customerName: o.customerName,
      email: o.email,
      total: o.total,
      refundedTotal: o.refundedTotal,
      paymentMethod: o.paymentMethod,
      needsAttention: o.needsAttention,
      createdAt: o.createdAt,
      paidAt: o.paidAt,
    })),
  };
}

const refundable = (o: Order) =>
  Math.max(
    0,
    o.total -
      o.refunds
        .filter((r) => r.status !== 'failed')
        .reduce((n, r) => n + r.amount, 0)
  );

function orderAction(db: Db, o: Order, action: string, body: unknown) {
  const at = now();
  switch (action) {
    case 'ship': {
      const input = parse(s.shipInput, body);
      if (!['paid', 'confirmed', 'shipped'].includes(o.status))
        fail(
          409,
          `An order that is ${o.status.replace('_', ' ')} cannot be shipped`
        );
      o.shipments.push({
        id: id(),
        orderId: o.id,
        carrier: input.carrier,
        trackingNumber: input.trackingNumber,
        trackingUrl: input.trackingUrl ?? null,
        returnRequestId: null,
        shippedAt: at,
      });
      Object.assign(o, { status: 'shipped', shippedAt: at });
      break;
    }
    case 'deliver':
      if (o.status !== 'shipped')
        fail(409, 'Only shipped orders can be marked delivered');
      if (o.paymentMethod === 'cod') {
        o.payments.push({
          id: id(),
          orderId: o.id,
          provider: 'cod',
          providerOrderId: `cod-${o.id}`,
          providerPaymentId: `cod-${o.id}`,
          status: 'captured',
          amount: o.total,
          createdAt: at,
          updatedAt: at,
        });
        o.paidAt = at;
      }
      Object.assign(o, { status: 'delivered', deliveredAt: at });
      break;
    case 'confirm':
      confirmCod(o);
      break;
    case 'rto': {
      const input = parse(s.rtoInput, body ?? {});
      if (o.paymentMethod !== 'cod' || o.status !== 'shipped')
        fail(
          409,
          'Only shipped cash on delivery orders can be marked returned to origin'
        );
      if (input.restock) releaseStock(db, o);
      else for (const i of o.items) i.stockReserved = false;
      Object.assign(o, { status: 'rto', rtoAt: at });
      break;
    }
    case 'cancel':
      if (
        ![
          'pending_payment',
          'expired',
          'awaiting_confirmation',
          'confirmed',
        ].includes(o.status)
      )
        fail(
          409,
          o.paymentMethod === 'cod'
            ? 'Shipped orders can no longer be cancelled. Mark them returned to origin if refused.'
            : 'Paid orders are cancelled by refunding them'
        );
      releaseStock(db, o);
      Object.assign(o, {
        status: 'cancelled',
        cancelledAt: at,
        expiresAt: null,
      });
      break;
    case 'refunds': {
      const input = parse(s.refundInput, body);
      if (!o.paidAt)
        fail(
          409,
          o.paymentMethod === 'cod'
            ? 'Nothing has been collected on this order yet. Cancel it instead.'
            : 'Only paid orders can be refunded'
        );
      const method =
        input.method ?? (o.paymentMethod === 'cod' ? 'manual' : 'gateway');
      if (method === 'gateway' && o.paymentMethod === 'cod')
        fail(
          400,
          'Cash on delivery orders are refunded manually, by UPI or bank transfer'
        );
      const left = refundable(o);
      const amount = input.amount ?? left;
      if (amount <= 0 || amount > left)
        fail(
          400,
          left > 0
            ? 'That is more than is left to refund'
            : 'This order is already fully refunded'
        );
      o.refunds.push({
        id: id(),
        orderId: o.id,
        method,
        reference: input.reference ?? null,
        amount,
        status: 'processed',
        reason: input.reason ?? null,
        createdAt: at,
        updatedAt: at,
      });
      if (input.restock) releaseStock(db, o);
      o.refundedTotal += amount;
      o.status = o.refundedTotal >= o.total ? 'refunded' : 'partially_refunded';
      o.updatedAt = at;
      return { order: o, refunds: o.refunds };
    }
    case 'resolve':
      o.needsAttention = false;
      return { id: o.id, needsAttention: false };
    default:
      return fail(404, 'Not found');
  }
  o.updatedAt = at;
  return o;
}

// ------------------------------------------------------------ routing

const admin =
  (fn: Handler): Handler =>
  (db, req, params) => {
    me(db);
    return fn(db, req, params);
  };

const routes: [string, RegExp, Handler][] = [
  // Storefront
  ['GET', /^\/store$/, (db) => storeInfo(db)],
  [
    'GET',
    /^\/store\/layout\/([a-z]+)$/,
    (db, _r, [t]) =>
      TEMPLATES.includes(t!)
        ? storeLayout(db, t as keyof Db['layouts'])
        : fail(404, 'Unknown template'),
  ],
  ['GET', /^\/store\/products$/, (db, r) => storeProducts(db, r.query)],
  [
    'GET',
    /^\/store\/products\/([^/]+)$/,
    (db, _r, [slug]) => storeProduct(db, slug!),
  ],
  [
    'GET',
    /^\/store\/pages\/([^/]+)$/,
    (db, _r, [slug]) => {
      const p = db.pages.find((p) => p.slug === slug && p.published);
      return p ? { ...p, published: undefined } : fail(404, 'Page not found');
    },
  ],
  ['GET', /^\/store\/cart$/, (db) => cartView(db)],
  [
    'POST',
    /^\/store\/cart\/items$/,
    (db, r) => {
      const input = parse(s.cartLine, r.body);
      const found = findVariant(db, input.variantId);
      if (!found || found.product.status !== 'active' || !found.variant.active)
        fail(400, 'That product is not available');
      const line = db.cart.find((l) => l.variantId === input.variantId);
      const quantity = Math.min(99, (line?.quantity ?? 0) + input.quantity);
      const stock = found!.variant.stock;
      if (stock !== null && quantity > stock)
        fail(
          409,
          stock === 0
            ? 'That item is out of stock'
            : `Only ${stock} left in stock`
        );
      if (line) line.quantity = quantity;
      else if (db.cart.length >= 50) fail(400, 'Your cart is full');
      else db.cart.push({ variantId: input.variantId, quantity });
      return cartView(db);
    },
  ],
  [
    'PATCH',
    /^\/store\/cart\/items\/([^/]+)$/,
    (db, r, [variantId]) => {
      const { quantity } = parse(s.cartQuantity, r.body);
      const stock = findVariant(db, variantId!)?.variant.stock;
      if (quantity > 0 && stock != null && quantity > stock)
        fail(409, `Only ${stock} left in stock`);
      db.cart = db.cart.flatMap((l) =>
        l.variantId !== variantId
          ? [l]
          : quantity > 0
            ? [{ ...l, quantity }]
            : []
      );
      return cartView(db);
    },
  ],
  [
    'DELETE',
    /^\/store\/cart\/items\/([^/]+)$/,
    (db, _r, [variantId]) => {
      db.cart = db.cart.filter((l) => l.variantId !== variantId);
      return cartView(db);
    },
  ],
  [
    'POST',
    /^\/store\/checkout\/quote$/,
    (db, r) => {
      const { stateCode } = parse(s.quoteSchema, r.body);
      const lines = cartLines(db);
      const { lines: _lines, ...totals } = price(db, lines, stateCode);
      return { ...totals, cod: codCheck(db, lines, totals.total, stateCode) };
    },
  ],
  ['POST', /^\/store\/checkout$/, (db, r) => checkout(db, r)],
  [
    'POST',
    /^\/store\/checkout\/([^/]+)\/simulate-payment$/,
    (db, _r, [orderId]) => simulatePayment(db, orderId!),
  ],
  [
    'GET',
    /^\/store\/orders\/([^/]+)$/,
    (db, _r, [orderId]) => shopperOrder(findOrder(db, orderId!)),
  ],
  [
    'POST',
    /^\/store\/orders\/([^/]+)\/confirm$/,
    (db, _r, [orderId]) => shopperOrder(confirmCod(findOrder(db, orderId!))),
  ],
  // Shopper accounts are in the full demo only: checkout treats this as a guest.
  ['GET', /^\/store\/auth\/me$/, () => fail(401, 'Not logged in')],

  // Dashboard
  ['GET', /^\/auth\/staff\/me$/, (db) => me(db)],
  [
    'POST',
    /^\/auth\/staff\/login$/,
    (db) => {
      db.loggedIn = true;
      return me(db);
    },
  ],
  [
    'POST',
    /^\/auth\/staff\/logout$/,
    (db) => {
      db.loggedIn = false;
    },
  ],
  ['GET', /^\/admin\/summary$/, admin((db) => summary(db))],
  ['GET', /^\/admin\/settings$/, admin((db) => settingsView(db))],
  [
    'PUT',
    /^\/admin\/settings$/,
    admin((db, r) => {
      const input = parse(s.settingsInput, r.body);
      if (
        input.gstin &&
        input.stateCode &&
        input.gstin.slice(0, 2) !== input.stateCode
      )
        fail(400, 'The GSTIN does not match the selected state');
      Object.assign(db.settings, {
        name: input.name,
        legalName: input.legalName ?? null,
        gstin: input.gstin ?? null,
        stateCode: input.stateCode ?? input.gstin?.slice(0, 2) ?? null,
        supportEmail: input.supportEmail ?? null,
        supportPhone: input.supportPhone ?? null,
        address: input.address ?? null,
      });
      return settingsView(db);
    }),
  ],
  [
    'PUT',
    /^\/admin\/shipping-rates$/,
    admin((db, r) => {
      const input = parse(s.shippingRatesInput, r.body);
      db.settings.shippingRates = (
        ['same_state', 'rest_of_india'] as const
      ).map((zone) => ({ zone, ...input[zone] }));
      return settingsView(db);
    }),
  ],
  [
    'PUT',
    /^\/admin\/cod$/,
    admin((db, r) => {
      db.settings.cod = parse(s.codSettingsSchema, r.body);
      return settingsView(db);
    }),
  ],
  [
    'PUT',
    /^\/admin\/returns$/,
    admin((db, r) => {
      db.settings.returns = parse(s.storeReturnSettingsSchema, r.body);
      return settingsView(db);
    }),
  ],
  ['PUT', /^\/admin\/payments$/, admin(() => fail(403, FULL_DEMO))],
  ['DELETE', /^\/admin\/payments$/, admin(() => fail(403, FULL_DEMO))],
  [
    'POST',
    /^\/admin\/(publish|unpublish)$/,
    admin((db, _r, [action]) => {
      const open = action === 'publish';
      if (open && !db.settings.stateCode)
        fail(
          409,
          'Add your business state in Settings so GST can be worked out'
        );
      db.settings.published = open;
      db.settings.publishedAt = open ? now() : null;
      return settingsView(db);
    }),
  ],
  ['GET', /^\/admin\/products$/, admin((db, r) => adminProducts(db, r.query))],
  [
    'GET',
    /^\/admin\/products\/([^/]+)$/,
    admin((db, _r, [pid]) => findProduct(db, pid!)),
  ],
  [
    'POST',
    /^\/admin\/products$/,
    admin((db, r) => {
      const input = parse(s.productInput, r.body);
      const at = now();
      const p: Product = {
        id: id(),
        categoryId: null,
        type: input.type,
        title: input.title,
        slug: '',
        description: '',
        hsnCode: null,
        gstRateBps: input.gstRateBps,
        status: 'draft',
        featured: false,
        codAvailable: true,
        returnPolicy: null,
        createdAt: at,
        updatedAt: at,
        options: [],
        variants: [],
        images: [],
      };
      saveProduct(db, p, input);
      db.products.push(p);
      return p;
    }),
  ],
  [
    'PUT',
    /^\/admin\/products\/([^/]+)$/,
    admin((db, r, [pid]) => {
      const p = findProduct(db, pid!);
      const input = parse(s.productInput, r.body);
      if (p.type !== input.type)
        fail(
          400,
          'A product cannot change between physical and digital. Create a new product instead.'
        );
      return saveProduct(db, p, input);
    }),
  ],
  [
    'DELETE',
    /^\/admin\/products\/([^/]+)$/,
    admin((db, _r, [pid]) => {
      const p = findProduct(db, pid!);
      p.status = 'archived';
      p.updatedAt = now();
    }),
  ],
  [
    'POST',
    /^\/admin\/variants\/[^/]+\/assets$/,
    admin(() => fail(403, FULL_DEMO)),
  ],
  ['DELETE', /^\/admin\/assets\/[^/]+$/, admin(() => fail(403, FULL_DEMO))],
  ['GET', /^\/admin\/categories$/, admin((db) => adminCategories(db))],
  [
    'POST',
    /^\/admin\/categories$/,
    admin((db, r) => saveCategory(db, null, r.body)),
  ],
  [
    'PUT',
    /^\/admin\/categories\/([^/]+)$/,
    admin((db, r, [cid]) =>
      saveCategory(
        db,
        db.categories.find((c) => c.id === cid) ??
          fail(404, 'Category not found'),
        r.body
      )
    ),
  ],
  [
    'DELETE',
    /^\/admin\/categories\/([^/]+)$/,
    admin((db, _r, [cid]) => {
      if (!db.categories.some((c) => c.id === cid))
        fail(404, 'Category not found');
      db.categories = db.categories.filter((c) => c.id !== cid);
      for (const p of db.products)
        if (p.categoryId === cid) p.categoryId = null;
    }),
  ],
  ['GET', /^\/admin\/orders$/, admin((db, r) => adminOrders(db, r.query))],
  [
    'GET',
    /^\/admin\/orders\/([^/]+)$/,
    admin((db, _r, [oid]) => {
      const o = findOrder(db, oid!);
      return { ...o, refundable: refundable(o) };
    }),
  ],
  [
    'POST',
    /^\/admin\/orders\/([^/]+)\/([a-z]+)$/,
    admin((db, r, [oid, action]) =>
      orderAction(db, findOrder(db, oid!), action!, r.body)
    ),
  ],
];

/** One API call, answered from the demo database. */
export async function handle(
  method: string,
  url: string,
  body: unknown,
  form?: FormData
): Promise<unknown> {
  const [path = '', search = ''] = url.split('?');
  const req: Req = {
    method,
    path,
    query: new URLSearchParams(search),
    body,
    form,
  };
  // Uploads are the one async step: read the file before touching the data.
  if (method === 'POST' && path === '/admin/uploads/images') {
    if (!loadDb().loggedIn) fail(401, 'Not logged in');
    return imageDataUrl(form);
  }
  for (const [m, pattern, fn] of routes) {
    const match = pattern.exec(path);
    if (!match || m !== method) continue;
    const db = loadDb();
    const expired = expireStale(db);
    const result = fn(db, req, match.slice(1).map(decodeURIComponent));
    if (method !== 'GET' || expired) saveDb(db);
    // A copy, so callers never hold the database's own objects.
    return result === undefined ? undefined : structuredClone(result);
  }
  return fail(404, 'Not found');
}

/**
 * A GET answered from the untouched snapshot: the same at build time and in
 * the browser before hydration, for content rendered into the static HTML.
 */
export function pristineGet<T>(url: string): T {
  const [path = '', search = ''] = url.split('?');
  for (const [m, pattern, fn] of routes) {
    const match = pattern.exec(path);
    if (!match || m !== 'GET') continue;
    const req = {
      method: m,
      path,
      query: new URLSearchParams(search),
      body: undefined,
    };
    return fn(
      structuredClone(pristineDb()),
      req,
      match.slice(1).map(decodeURIComponent)
    ) as T;
  }
  return fail(404, 'Not found');
}
