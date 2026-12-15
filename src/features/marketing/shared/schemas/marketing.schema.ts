import { z } from 'zod';

export const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const instant = z.iso.datetime({ offset: false }).nullable();
export const target = z.strictObject({
  type: z.enum(['PRODUCT', 'CATEGORY', 'BRAND']),
  ids: z.array(id).min(1).max(20),
});
export const discount = z
  .strictObject({
    type: z.enum(['PERCENT_BPS', 'FIXED_PER_ITEM']),
    valueMinorOrBps: z.number().int().min(1).max(1_000_000_000),
  })
  .refine(
    (value) => value.type !== 'PERCENT_BPS' || value.valueMinorOrBps <= 10_000,
  );
const common = {
  id,
  schemaVersion: z.literal(2),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  active: z.boolean(),
  startAt: instant,
  endAt: instant,
  revision: z.number().int().positive(),
  createdAt: instant,
  updatedAt: instant,
};
export const campaign = z.strictObject({
  ...common,
  label: z.string().min(1).max(120),
  kind: z.enum(['FLASH_SALE', 'SEASONAL', 'STANDARD']),
  target,
  discount,
  priority: z.number().int().min(0).max(100),
  minEligibleMinor: z.number().int().min(0).max(1_000_000_000),
  maxDiscountMinor: z.number().int().min(1).max(1_000_000_000).nullable(),
});
export const coupon = z.strictObject({
  ...common,
  status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED']),
  label: z.string().min(1).max(120),
  codeLast4: z.string().length(4),
  target,
  discount,
  minEligibleMinor: z.number().int().min(0).max(1_000_000_000),
  maxDiscountMinor: z.number().int().min(1).max(1_000_000_000).nullable(),
  globalLimit: z.number().int().min(1).max(1_000_000),
  perUserLimit: z.number().int().min(1).max(1_000),
  redeemedCount: z.number().int().min(0),
});
export const managedSection = z.strictObject({
  ...common,
  title: z.string().min(1).max(120),
  type: z.enum([
    'FEATURED_PRODUCTS',
    'NEW_ARRIVALS',
    'CURATED_PRODUCTS',
    'FLASH_SALES',
    'PROMOTIONAL_COLLECTION',
  ]),
  sortOrder: z.number().int().min(0).max(999),
  productIds: z.array(id).max(12),
  campaignId: id.nullable(),
});
export const legacySection = z.strictObject({
  id,
  schemaVersion: z.literal(1),
  title: z.string(),
  type: z.string(),
  status: z.enum(['LEGACY_ACTIVE', 'LEGACY_INACTIVE']),
  active: z.boolean(),
  sortOrder: z.number().int(),
  productIds: z.array(id).max(12),
  legacy: z.literal(true),
});
export const envelope = <T extends z.ZodType>(result: T) =>
  z.strictObject({ schemaVersion: z.literal(1), result });
export const campaignList = envelope(
  z.strictObject({
    items: z.array(campaign).max(20),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const campaignDetail = envelope(z.strictObject({ campaign }));
export const couponList = envelope(
  z.strictObject({
    items: z.array(coupon).max(20),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const couponDetail = envelope(z.strictObject({ coupon }));
export const couponCreated = envelope(
  z.strictObject({ coupon, code: z.string().regex(/^[A-Za-z0-9-]{8,64}$/) }),
);
export const sectionList = envelope(
  z.strictObject({
    items: z.array(managedSection).max(20),
    legacyItems: z.array(legacySection).max(12).optional(),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const sectionDetail = envelope(
  z.strictObject({
    section: z.discriminatedUnion('schemaVersion', [
      managedSection,
      legacySection,
    ]),
  }),
);
export const targetsList = envelope(
  z.strictObject({
    items: z
      .array(
        z.strictObject({
          id,
          name: z.string().min(1).max(120),
          availability: z
            .enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'])
            .optional(),
        }),
      )
      .max(25),
    nextCursor: z.string().min(1).max(512).optional(),
  }),
);
export type Campaign = z.infer<typeof campaign>;
export type Coupon = z.infer<typeof coupon>;
export type ManagedSection = z.infer<typeof managedSection>;
export type Section = z.infer<typeof sectionDetail>['result']['section'];
export type Target = z.infer<typeof target>;
export type Discount = z.infer<typeof discount>;
