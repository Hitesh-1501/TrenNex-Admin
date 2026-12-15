import { z } from 'zod';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((value) =>
    [...value].every((character) => character.charCodeAt(0) >= 32),
  );
export const descriptionSchema = z.string().max(2000);
export const sortOrderSchema = z.number().int().min(0).max(1_000_000);
export const categoryIconSchema = z.strictObject({
  storagePath: z
    .string()
    .max(512)
    .regex(
      /^(?:catalog\/categories\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)|catalog\/media\/med_[a-f0-9]{24}\/thumb\.webp)$/i,
    )
    .refine((value) =>
      value.split('/').every((part) => part && part !== '.' && part !== '..'),
    ),
  url: z.url().max(2048).startsWith('https://'),
  altText: z.string().max(200).optional(),
});
const common = {
  id: idSchema,
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  name: nameSchema,
  active: z.boolean(),
  sortOrder: sortOrderSchema,
  revision: z.number().int().min(1),
};
export const categorySchema = z.strictObject({
  ...common,
  description: descriptionSchema,
  icon: categoryIconSchema.nullable(),
  parentId: idSchema.nullable(),
  level: z.number().int().min(0),
});
export const brandSchema = z.strictObject({
  ...common,
  description: descriptionSchema,
  logo: categoryIconSchema.nullable().optional(),
});
export const categoryDetailSchema = categorySchema.extend({
  path: z.array(idSchema).min(1),
});
export const brandDetailSchema = brandSchema;
export const categoryListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(categorySchema).max(50),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const brandListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(brandSchema).max(50),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const catalogReferencesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    categories: z.array(categorySchema).max(50),
    brands: z.array(brandSchema).max(50),
  }),
});
export const catalogOperationStatusSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('UNCONFIRMED') }),
    z.strictObject({
      state: z.literal('COMMITTED'),
      targetType: z.enum(['category', 'brand', 'product', 'variant']),
      action: z.enum(['SAVE', 'SET_ACTIVE', 'PUBLISH', 'ARCHIVE']),
      targetId: idSchema,
      productId: idSchema.optional(),
    }),
  ]),
});
export const productReadinessSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    productId: idSchema,
    revision: z.number().int().positive(),
    ready: z.boolean(),
    checks: z
      .array(
        z.strictObject({
          code: z.enum([
            'DRAFT_STATUS',
            'PRODUCT_NAME',
            'SHORT_DESCRIPTION',
            'DESCRIPTION',
            'SHIPPING',
            'RETURNS',
            'ACTIVE_ROOT_CATEGORY',
            'ACTIVE_BRAND',
            'APPROVED_PRODUCT_MEDIA',
            'ACTIVE_VARIANT',
            'VARIANT_PRICING',
            'INVENTORY_CONSISTENCY',
            'VARIANT_LIMIT',
          ]),
          status: z.enum(['SATISFIED', 'MISSING']),
        }),
      )
      .length(13),
  }),
});
export const categoryMutationSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ category: categoryDetailSchema }),
});
export const brandMutationSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ brand: brandDetailSchema }),
});
export const productImageSchema = z.strictObject({
  storagePath: z
    .string()
    .max(512)
    .regex(
      /^(?:catalog\/products\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp)|catalog\/media\/med_[a-f0-9]{24}\/(?:full|thumb)\.webp)$/i,
    )
    .refine((value) =>
      value.split('/').every((part) => part && part !== '.' && part !== '..'),
    ),
  url: z.url().max(2048).startsWith('https://'),
  altText: z.string().max(200),
  sortOrder: z.number().int().optional(),
});
export const productSummarySchema = z.strictObject({
  id: idSchema,
  legacyId: z.number().int().positive().max(2147483647),
  name: nameSchema,
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
  productType: z.enum(['SIMPLE', 'VARIABLE']).optional(),
  categoryId: idSchema.nullable(),
  brandId: idSchema.nullable(),
  minPriceMinor: z.number().int().positive().nullable(),
  thumbnail: productImageSchema.nullable(),
  updatedAt: z.iso.datetime().nullable(),
  revision: z.number().int().positive(),
});
export const productDetailSchema = productSummarySchema.extend({
  slug: z.string(),
  simpleVariant: z
    .strictObject({
      id: idSchema,
      sku: z.string().regex(/^[A-Z0-9_-]{1,64}$/),
      priceMinor: z.number().int().positive(),
      mrpMinor: z.number().int().positive(),
    })
    .nullable()
    .optional(),
  shortDescription: z.string().max(350),
  description: descriptionSchema,
  tags: z.array(z.string().max(40)).max(20),
  specifications: z.record(z.string(), z.string()),
  shippingInformation: z.string().max(500),
  warrantyInformation: z.string().max(500),
  returnPolicy: z.string().max(500),
  images: z.array(productImageSchema).max(20),
  featured: z.boolean(),
  newArrival: z.boolean(),
  sortOrder: sortOrderSchema,
  maxPriceMinor: z.number().int().positive().nullable(),
  minMrpMinor: z.number().int().positive().nullable(),
  discountPercent: z.number().min(0).max(100),
  availability: z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']),
  publishedAt: z.iso.datetime().nullable(),
});
export const productListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(productSummarySchema).max(25),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const productDetailResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ product: productDetailSchema }),
});
export type ProductSummary = z.infer<typeof productSummarySchema>;
export type ProductDetail = z.infer<typeof productDetailSchema>;
const variantFields = {
  id: idSchema,
  productId: idSchema,
  sku: z.string().regex(/^[A-Z0-9_-]{1,64}$/),
  name: nameSchema,
  attributes: z
    .record(
      z
        .string()
        .regex(/^[A-Za-z0-9][A-Za-z0-9 _-]*$/)
        .max(40),
      z.string().min(1).max(120),
    )
    .refine((value) => Object.keys(value).length <= 30),
  priceMinor: z.number().int().min(1).max(1_000_000_000_000),
  mrpMinor: z.number().int().min(1).max(1_000_000_000_000),
  active: z.boolean(),
  sortOrder: sortOrderSchema,
  revision: z.number().int().positive(),
  image: productImageSchema.nullable(),
};
export const variantSummarySchema = z
  .strictObject(variantFields)
  .refine((value) => value.mrpMinor >= value.priceMinor);
export const variantDetailSchema = variantSummarySchema;
export const variantListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(variantSummarySchema).max(50),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const variantDetailResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ variant: variantDetailSchema }),
});
export const variantMutationSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    variant: variantDetailSchema,
    productRevision: z.number().int().positive(),
  }),
});
export type VariantSummary = z.infer<typeof variantSummarySchema>;
export type VariantDetail = z.infer<typeof variantDetailSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Brand = z.infer<typeof brandSchema>;

export type CatalogFailureKind =
  | 'expired'
  | 'denied'
  | 'duplicate'
  | 'not-found'
  | 'conflict'
  | 'restricted'
  | 'validation'
  | 'invalid-response'
  | 'recovery-expired'
  | 'offline'
  | 'uncertain';
export class CatalogFailure extends Error {
  constructor(public readonly kind: CatalogFailureKind) {
    super(kind);
  }
}
export function catalogMessage(error: unknown) {
  const kind = error instanceof CatalogFailure ? error.kind : 'uncertain';
  return {
    expired: 'Your session expired. Sign in again.',
    denied: 'Your catalog access is no longer available.',
    duplicate: 'That name or identifier is already reserved.',
    'not-found': 'This record was not found or is no longer available.',
    conflict:
      'This record changed. Refresh and review your edits before trying again.',
    restricted:
      'A catalog dependency or prerequisite blocks this change. Review related active records or publication requirements, then refresh and retry.',
    validation: 'Review the submitted fields and try again.',
    'invalid-response':
      'The server returned an unexpected response. No change is confirmed.',
    'recovery-expired':
      'Coupon code recovery expired. Check trusted status to view the existing coupon; do not create another coupon for this operation.',
    offline: 'You are offline. Reconnect before trying again.',
    uncertain:
      'The result could not be confirmed. Retry the same action to check its outcome.',
  }[kind];
}
function classify(error: unknown): CatalogFailure {
  if (error instanceof CatalogFailure) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'functions/unauthenticated')
    return new CatalogFailure('expired');
  if (code === 'functions/permission-denied')
    return new CatalogFailure('denied');
  if (code === 'functions/already-exists')
    return new CatalogFailure('duplicate');
  if (code === 'functions/not-found') return new CatalogFailure('not-found');
  if (code === 'functions/aborted') return new CatalogFailure('conflict');
  if (
    code === 'functions/failed-precondition' &&
    typeof error === 'object' &&
    error !== null &&
    'details' in error &&
    typeof error.details === 'object' &&
    error.details !== null &&
    'reason' in error.details &&
    error.details.reason === 'COUPON_RECOVERY_EXPIRED'
  )
    return new CatalogFailure('recovery-expired');
  if (code === 'functions/failed-precondition')
    return new CatalogFailure('restricted');
  if (code === 'functions/invalid-argument')
    return new CatalogFailure('validation');
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return new CatalogFailure('offline');
  return new CatalogFailure('uncertain');
}
export async function callCatalog<T>(
  name: string,
  request: object,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  raw: Record<string, unknown> = import.meta.env,
  timeoutMs = 60000,
): Promise<T> {
  if (signal?.aborted) throw new CatalogFailure('uncertain');
  let data: unknown;
  try {
    const { functions, sdk } = await getStagingFirebaseFunctions(raw);
    if (signal?.aborted) throw new CatalogFailure('uncertain');
    data = (
      await sdk.httpsCallable<object, unknown>(functions, name, {
        timeout: timeoutMs,
      })(request)
    ).data;
  } catch (error) {
    throw classify(error);
  }
  if (signal?.aborted) throw new CatalogFailure('uncertain');
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new CatalogFailure('invalid-response');
  return parsed.data;
}
export function catalogKey(
  session: { uid: string; grantVersion: number; scopes: readonly string[] },
  project: string,
  feature: 'categories' | 'brands' | 'products',
  filters: readonly unknown[],
) {
  return [
    'adminCatalog',
    project,
    session.uid,
    session.grantVersion,
    [...session.scopes].sort().join(','),
    feature,
    ...filters,
  ] as const;
}
export function catalogOwner(session: {
  uid: string;
  grantVersion: number;
  scopes: readonly string[];
}) {
  return `${session.uid}:${session.grantVersion}:${[...session.scopes].sort().join(',')}`;
}
