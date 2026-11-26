/**
 * The store-wide look: colours, font, corners, logo and announcement. The
 * site editor edits a draft of it; shoppers see the published one.
 */
export type SiteTheme = {
  template: 'classic';
  colors: {
    primary: string;
    background: string;
    surface: string;
    text: string;
    muted: string;
  };
  font: 'system' | 'serif' | 'rounded' | 'mono';
  radius: 'none' | 'small' | 'large';
  logoUrl?: string;
  announcement?: string;
};

export type StoreInfo = {
  id: string;
  name: string;
  slug: string;
  hostname: string;
  published: boolean;
  acceptingOrders: boolean;
  paymentProvider: 'razorpay' | 'mock' | null;
  stateCode: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  cod: { enabled: boolean; fee: number };
  theme: SiteTheme;
  categories: { id: string; name: string; slug: string }[];
  pages: { slug: string; title: string }[];
};

export type ProductCard = {
  id: string;
  slug: string;
  title: string;
  type: 'physical' | 'digital';
  price: number;
  maxPrice: number;
  compareAtPrice: number | null;
  inStock: boolean;
  image: { url: string; alt: string } | null;
  /** The second image, shown on hover. */
  hoverImage: { url: string; alt: string } | null;
  swatches: { value: string; swatch: string }[];
};

export type ProductList = {
  items: ProductCard[];
  total: number;
  page: number;
  limit: number;
  category?: { id: string; name: string; slug: string };
};

export type ProductDetail = {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: 'physical' | 'digital';
  category: { name: string; slug: string } | null;
  options: { name: string; values: { value: string; swatch?: string }[] }[];
  images: { url: string; alt: string; optionValue: string | null }[];
  returns: { summary: string; conditions: string };
  cod: boolean;
  /** Delivery cost across zones (paise); null for digital products. */
  shipping: {
    min: number;
    max: number;
    freeAbove: number | null;
    /** Lower threshold in the store's own state (GST code `state`). */
    localFreeAbove: number | null;
    state: string | null;
  } | null;
  /** Other products from the same category (up to 4). */
  related: ProductCard[];
  variants: {
    id: string;
    title: string;
    options: string[];
    price: number;
    compareAtPrice: number | null;
    inStock: boolean;
    lowStock: number | null;
  }[];
};

export type Cart = {
  items: {
    variantId: string;
    productSlug: string;
    title: string;
    variantTitle: string | null;
    type: 'physical' | 'digital';
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    image: string | null;
    available: boolean;
    stockOk: boolean;
    maxQuantity: number;
  }[];
  subtotal: number;
  count: number;
  needsShipping: boolean;
};

export type ShopperOrder = {
  id: string;
  number: number;
  status: string;
  email: string;
  customerName: string | null;
  subtotal: number;
  shippingTotal: number;
  taxTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  refundedTotal: number;
  shippingAddress: Record<string, string> | null;
  createdAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  paymentMethod: 'prepaid' | 'cod';
  codFee: number;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  returns: ShopperReturns | null;
  items: {
    id: string;
    title: string;
    productType: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  shipments: {
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    shippedAt: string;
    exchange: boolean;
  }[];
  downloads: {
    id: string;
    filename: string;
    sizeBytes: number;
    downloadsUsed: number;
    maxDownloads: number;
    expiresAt: string;
  }[];
};

export type Customer = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
};

export type ShopperReturns = {
  items: {
    orderItemId: string;
    policySummary: string;
    conditions: string;
    refundUntil: string | null;
    exchangeUntil: string | null;
    returnableQuantity: number;
    canRefund: boolean;
    canExchange: boolean;
    exchangeChoices: { variantId: string; title: string }[];
  }[];
  requests: {
    id: string;
    number: number;
    type: 'refund' | 'exchange';
    status: string;
    reason: string;
    refundAmount: number | null;
    staffNote: string | null;
    createdAt: string;
    items: {
      title: string;
      quantity: number;
      replacementTitle: string | null;
    }[];
  }[];
};
