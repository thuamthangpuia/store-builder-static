/*
 * Request checks, copied from the API (apps/api/src/modules/...) so the
 * demo refuses the same input with the same messages.
 */
import { z } from 'zod';
import { GSTIN_PATTERN, PINCODE_PATTERN, STATE_CODES } from '@/lib/india';
import { isSafeImageSrc } from '@/lib/rich-text';

const stateCode = z.enum(STATE_CODES, { message: 'Choose a state' });

const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Use lowercase letters, digits and hyphens'
  )
  .max(120);

const windowSchema = z.object({
  allowed: z.boolean(),
  days: z.number().int().min(0).max(90),
});

export const returnPolicySchema = z.object({
  refund: windowSchema,
  exchange: windowSchema,
  returnShippingFee: z.number().int().min(0).max(100_000).default(0),
  conditions: z.string().trim().max(500).default(''),
});

export const storeReturnSettingsSchema = returnPolicySchema.extend({
  assumeDeliveredAfterDays: z.number().int().min(1).max(60).default(10),
});

export const codSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  fee: z.number().int().min(0).max(100_000).default(0),
  minOrder: z.number().int().min(0).max(100_000_000).nullable().default(null),
  maxOrder: z
    .number()
    .int()
    .min(0)
    .max(100_000_000)
    .nullable()
    .default(500_000),
  states: z.array(stateCode).max(40).nullable().default(null),
  requireConfirmation: z.boolean().default(true),
  autoCancelHours: z.number().int().min(1).max(168).default(48),
});

export const MAX_OPTIONS = 3;
const MAX_VARIANTS = 100;

const optionInput = z.object({
  name: z.string().trim().min(1).max(40),
  values: z
    .array(
      z.object({
        value: z.string().trim().min(1).max(60),
        swatch: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/, 'Swatches are colours like #1a2b3c')
          .optional()
          .nullable()
          .or(z.literal('').transform(() => null)),
      })
    )
    .min(1)
    .max(100),
});

export const productInput = z.object({
  title: z.string().trim().min(1).max(200),
  slug: slugField.optional(),
  description: z.string().max(20_000).default(''),
  type: z.enum(['physical', 'digital']),
  categoryId: z.string().optional().nullable(),
  hsnCode: z
    .string()
    .trim()
    .regex(/^[0-9]{4,8}$/, 'HSN/SAC is 4 to 8 digits')
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  gstRateBps: z.number().int().min(0).max(4000).default(1800),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  featured: z.boolean().default(false),
  codAvailable: z.boolean().default(true),
  returnPolicy: returnPolicySchema.nullable().default(null),
  options: z.array(optionInput).max(MAX_OPTIONS).default([]),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        options: z
          .array(z.string().trim().min(1).max(60))
          .max(MAX_OPTIONS)
          .default([]),
        sku: z.string().trim().max(64).optional().nullable(),
        price: z
          .number()
          .int()
          .min(100, 'Minimum price is ₹1')
          .max(100_000_000),
        compareAtPrice: z
          .number()
          .int()
          .min(0)
          .max(100_000_000)
          .optional()
          .nullable(),
        stock: z.number().int().min(0).max(1_000_000).optional().nullable(),
        weightGrams: z
          .number()
          .int()
          .min(0)
          .max(1_000_000)
          .optional()
          .nullable(),
      })
    )
    .min(1)
    .max(MAX_VARIANTS),
  images: z
    .array(
      z.object({
        url: z.string().min(1).max(2_000_000),
        alt: z.string().max(200).default(''),
        optionValue: z.string().trim().max(60).optional().nullable(),
      })
    )
    .max(30)
    .optional(),
});

export type ProductInput = z.infer<typeof productInput>;

export const categoryInput = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugField.optional(),
  position: z.number().int().min(0).max(10_000).default(0),
  imageUrl: z.preprocess(
    (v) => (v === '' ? null : v),
    z
      .string()
      .trim()
      .refine(isSafeImageSrc, 'Images must start with https://, http:// or /')
      .nullable()
      .default(null)
  ),
});

const addressSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+ -]{8,16}$/, 'Enter a valid phone number'),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  stateCode,
  pincode: z.string().trim().regex(PINCODE_PATTERN, 'Enter a 6-digit PIN code'),
});

export const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).optional(),
  stateCode,
  shippingAddress: addressSchema.optional(),
  paymentMethod: z.enum(['prepaid', 'cod']).default('prepaid'),
});

export const quoteSchema = z.object({ stateCode });

export const cartLine = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(99),
});

export const cartQuantity = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

export const settingsInput = z.object({
  name: z.string().trim().min(2).max(120),
  legalName: z.string().trim().max(200).optional().nullable(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_PATTERN, 'Enter a valid 15-character GSTIN')
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  stateCode: stateCode.optional().nullable(),
  supportEmail: z
    .string()
    .trim()
    .email()
    .max(254)
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  supportPhone: z.string().trim().max(20).optional().nullable(),
  address: z
    .object({
      line1: z.string().trim().min(1).max(200),
      line2: z.string().trim().max(200).optional(),
      city: z.string().trim().min(1).max(100),
      stateCode,
      pincode: z
        .string()
        .trim()
        .regex(PINCODE_PATTERN, 'Enter a 6-digit PIN code'),
    })
    .optional()
    .nullable(),
});

const rate = z.object({
  rate: z.number().int().min(0).max(10_000_000),
  freeAbove: z.number().int().min(0).max(100_000_000).nullable(),
});
export const shippingRatesInput = z.object({
  same_state: rate,
  rest_of_india: rate,
});

export const shipInput = z.object({
  carrier: z.string().trim().min(1).max(80),
  trackingNumber: z.string().trim().min(1).max(80),
  trackingUrl: z
    .url()
    .max(2000)
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

export const refundInput = z.object({
  amount: z.number().int().min(100).optional(),
  reason: z.string().trim().max(500).optional(),
  restock: z.boolean().default(false),
  method: z.enum(['gateway', 'manual']).optional(),
  reference: z.string().trim().max(120).optional(),
});

export const rtoInput = z.object({ restock: z.boolean().default(true) });
