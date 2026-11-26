/*
 * The demo's data: a snapshot of the seeded Kadam Footwear store
 * (src/data/demo.json, from scripts/snapshot.mjs) plus whatever the visitor
 * changed, kept in this browser's localStorage. Nothing leaves the browser.
 *
 * Every request reads the saved copy afresh and writes it back after a
 * change, so a storefront tab and a dashboard tab see each other's changes.
 */
import fixture from '@/data/demo.json';
import { BASE_PATH } from '@/lib/demo';
import type {
  CodSettings,
  ReturnPolicy,
  StoreReturnSettings,
} from '@/lib/policies';
import type { Section } from '@/lib/sections';
import type { SiteTheme } from '@/lib/types';

const KEY = 'store-builder-static-demo';

export type Variant = {
  id: string;
  productId: string;
  title: string;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  active: boolean;
  sku: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number | null;
  weightGrams: number | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  options: string[];
  assets: unknown[];
};

export type Product = {
  id: string;
  categoryId: string | null;
  type: 'physical' | 'digital';
  title: string;
  slug: string;
  description: string;
  hsnCode: string | null;
  gstRateBps: number;
  status: 'draft' | 'active' | 'archived';
  featured: boolean;
  codAvailable: boolean;
  returnPolicy: ReturnPolicy | null;
  createdAt: string;
  updatedAt: string;
  options: { name: string; values: { value: string; swatch?: string }[] }[];
  variants: Variant[];
  images: {
    id: string;
    productId: string;
    url: string;
    alt: string;
    optionValue: string | null;
    position: number;
    createdAt: string;
  }[];
};

export type Category = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  position: number;
  imageUrl: string | null;
  createdAt: string;
};

export type Page = {
  slug: string;
  title: string;
  body: string;
  content: unknown;
  published: boolean;
  updatedAt: string;
};

export type OrderItem = {
  id: string;
  orderId: string;
  variantId: string | null;
  productType: string;
  title: string;
  sku: string | null;
  hsnCode: string | null;
  unitPrice: number;
  quantity: number;
  gstRateBps: number;
  taxAmount: number;
  lineTotal: number;
  stockReserved: boolean;
  returnPolicy: ReturnPolicy | null;
};

export type Order = {
  id: string;
  number: number;
  customerId: string | null;
  email: string;
  phone: string | null;
  customerName: string | null;
  status: string;
  paymentMethod: 'prepaid' | 'cod';
  codFee: number;
  needsAttention: boolean;
  attentionReason: string | null;
  currency: string;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  refundedTotal: number;
  placeOfSupply: string;
  shippingAddress: Record<string, string> | null;
  expiresAt: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  confirmedAt: string | null;
  rtoAt: string | null;
  createdAt: string;
  updatedAt: string;
  returns: unknown[];
  items: OrderItem[];
  payments: {
    id: string;
    orderId: string;
    provider: string;
    providerOrderId: string;
    providerPaymentId: string | null;
    status: string;
    amount: number;
    createdAt: string;
    updatedAt: string;
  }[];
  refunds: {
    id: string;
    orderId: string;
    method: 'gateway' | 'manual';
    reference: string | null;
    amount: number;
    status: string;
    reason: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  shipments: {
    id: string;
    orderId: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    returnRequestId: string | null;
    shippedAt: string;
  }[];
  downloads: unknown[];
};

export type Settings = {
  id: string;
  name: string;
  slug: string;
  status: string;
  published: boolean;
  publishedAt: string | null;
  currency: string;
  legalName: string | null;
  gstin: string | null;
  stateCode: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  address: Record<string, string> | null;
  plan: string;
  domains: unknown[];
  shippingRates: {
    zone: 'same_state' | 'rest_of_india';
    rate: number;
    freeAbove: number | null;
  }[];
  payment: Record<string, unknown> | null;
  cod: CodSettings;
  returns: StoreReturnSettings;
  checklist: { business: boolean; payments: boolean };
};

export type Db = {
  /** The snapshot this copy came from; a new snapshot starts afresh. */
  version: string;
  user: { id: string; name: string; email: string };
  settings: Settings;
  theme: SiteTheme;
  categories: Category[];
  products: Product[];
  pages: Page[];
  layouts: Record<
    'home' | 'product' | 'list' | 'page' | 'header' | 'footer',
    Section[]
  >;
  orders: Order[];
  customers: number;
  cart: { variantId: string; quantity: number }[];
  /** The one-click dashboard login. */
  loggedIn: boolean;
};

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/**
 * The snapshot as a fresh database. Dates move forward by `shift` ms, so
 * past orders stay "days ago" (the overview's 30-day chart) whenever the
 * demo is opened; media paths get the site's base path.
 */
function fromFixture(shift: number): Db {
  const json = JSON.stringify(fixture).replaceAll(
    '"/media/',
    `"${BASE_PATH}/media/`
  );
  const data = JSON.parse(json, (_k, v) =>
    shift && typeof v === 'string' && ISO.test(v)
      ? new Date(Date.parse(v) + shift).toISOString()
      : v
  );
  return {
    ...data,
    version: fixture.exportedAt,
    cart: [],
    loggedIn: false,
  } as Db;
}

let pristine: Db | null = null;

/**
 * The untouched snapshot without date shifting: the same on the server at
 * build time and in the browser, so pages can render it before hydration.
 */
export function pristineDb(): Db {
  return (pristine ??= fromFixture(0));
}

/** This browser's copy (the snapshot on first use). */
export function loadDb(): Db {
  if (typeof window === 'undefined') return structuredClone(pristineDb());
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Db | null;
    if (saved?.version === fixture.exportedAt) return saved;
  } catch {
    // Unreadable or blocked storage: start from the snapshot.
  }
  return fromFixture(Date.now() - Date.parse(fixture.exportedAt));
}

export function saveDb(db: Db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // Storage blocked or full: the change lasts until the page reloads.
  }
}

/** Forget every change made in this browser. */
export function resetDb() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.clear();
  } catch {
    // Nothing saved.
  }
}
