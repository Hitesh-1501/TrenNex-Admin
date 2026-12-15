import { z } from 'zod';

export const bannerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const iso = z.iso.datetime({ offset: false });
const image = z.strictObject({
  storagePath: z
    .string()
    .min(1)
    .max(512)
    .regex(/^catalog\/[A-Za-z0-9_./-]+$/),
  url: z.url().max(2048).startsWith('https://'),
  altText: z.string().max(240),
  sortOrder: z.number().int().min(0).max(999),
});
const destination = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('DISPLAY_ONLY') }),
  ...(['PRODUCT', 'CATEGORY', 'BRAND', 'PROMOTION'] as const).map((type) =>
    z.strictObject({ type: z.literal(type), id: bannerIdSchema }),
  ),
]);
const modern = z.strictObject({
  id: bannerIdSchema,
  schemaVersion: z.literal(2),
  title: z.string().min(1).max(120),
  subtitle: z.string().max(240),
  altText: z.string().min(1).max(240),
  mediaAssetId: bannerIdSchema,
  image: image.nullable(),
  placement: z.literal('HOME_HERO'),
  destination,
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(999),
  startAt: iso.nullable(),
  endAt: iso.nullable(),
  revision: z.number().int().positive(),
  createdAt: iso.nullable(),
  updatedAt: iso.nullable(),
  publishedAt: iso.nullable(),
  createdBy: z.string().min(1).max(128),
  updatedBy: z.string().min(1).max(128),
});
const legacy = z.strictObject({
  id: bannerIdSchema,
  schemaVersion: z.literal(1),
  title: z.string().min(1).max(120),
  subtitle: z.string().max(240),
  image: image.nullable(),
  placement: z.literal('HOME_HERO'),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(999),
  actionType: z.string().max(40),
  actionValue: z.string().nullable(),
  status: z.literal('LEGACY_ACTIVE'),
});
export const bannerSchema = z.discriminatedUnion('schemaVersion', [
  modern,
  legacy,
]);
export type Banner = z.infer<typeof bannerSchema>;
export type ManagedBanner = z.infer<typeof modern>;
export type BannerDestination = z.infer<typeof destination>;
const envelope = <T extends z.ZodType>(result: T) =>
  z.strictObject({ schemaVersion: z.literal(1), result });
export const bannerListSchema = envelope(
  z.strictObject({
    items: z.array(modern).max(20),
    legacyItems: z.array(legacy).max(100).optional(),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const bannerDetailSchema = envelope(
  z.strictObject({ banner: bannerSchema }),
);
export const bannerMutationSchema = envelope(
  z.strictObject({ banner: modern }),
);
export const bannerOperationSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('UNCONFIRMED'), operationId: z.uuid() }),
    z.strictObject({
      state: z.literal('COMMITTED'),
      operationId: z.uuid(),
      result: z.strictObject({ banner: modern }),
    }),
  ]),
);
export const bannerDestinationsSchema = envelope(
  z.strictObject({
    items: z
      .array(
        z.strictObject({
          id: bannerIdSchema,
          name: z.string().min(1).max(120),
          availability: z.enum(['IN_STOCK', 'LOW_STOCK']).optional(),
        }),
      )
      .max(25),
    nextCursor: z.string().min(1).max(512).optional(),
  }),
);

export const bannerFormSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(120),
    subtitle: z.string().trim().max(240),
    altText: z.string().trim().min(1).max(240),
    mediaAssetId: bannerIdSchema,
    placement: z.literal('HOME_HERO'),
    destinationType: z.enum([
      'PRODUCT',
      'CATEGORY',
      'BRAND',
      'DISPLAY_ONLY',
      'PROMOTION',
    ]),
    destinationId: z.string().max(128),
    sortOrder: z.coerce.number<number>().int().min(0).max(999),
    startLocal: z.string(),
    endLocal: z.string(),
  })
  .superRefine((value, context) => {
    if (
      value.destinationType !== 'DISPLAY_ONLY' &&
      !bannerIdSchema.safeParse(value.destinationId).success
    )
      context.addIssue({
        code: 'custom',
        path: ['destinationId'],
        message: 'Select a destination.',
      });
    const start = value.startLocal
      ? new Date(value.startLocal).getTime()
      : null;
    const end = value.endLocal ? new Date(value.endLocal).getTime() : null;
    if (start !== null && !Number.isFinite(start))
      context.addIssue({
        code: 'custom',
        path: ['startLocal'],
        message: 'Enter a valid start time.',
      });
    if (
      end !== null &&
      (!Number.isFinite(end) || (start !== null && end <= start))
    )
      context.addIssue({
        code: 'custom',
        path: ['endLocal'],
        message: 'End must be after start.',
      });
  });
export type BannerFormValues = z.infer<typeof bannerFormSchema>;
