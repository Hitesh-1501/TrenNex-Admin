import { z } from 'zod';

const count = z.number().int().safe().nonnegative();
const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const instant = z.iso
  .datetime({ offset: false })
  .refine((value) => !Number.isNaN(Date.parse(value)));
const unavailableValue = z.strictObject({
  available: z.literal(false),
  reason: z.enum([
    'NO_SETTLEMENT_LEDGER',
    'INCOMPLETE_ORDER_VALUE',
    'INVALID_ORDER_VALUE',
  ]),
});
const money = z.union([
  z.strictObject({
    available: z.literal(true),
    minor: count,
    currency: z.literal('INR'),
  }),
  unavailableValue,
]);

export const dashboardResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  generatedAt: z.number().int().safe().positive(),
  timezone: z.literal('UTC'),
  currency: z.literal('INR'),
  orderActivityRange: z.strictObject({ start: instant, endExclusive: instant }),
  sections: z.strictObject({
    catalog: z
      .strictObject({
        activeProducts: count,
        categories: count,
        brands: count,
        variants: count,
      })
      .optional(),
    inventory: z
      .strictObject({
        lowStockThreshold: count.min(1).max(20),
        totalTrackedVariants: count,
        inStockCount: count,
        lowStockCount: count,
        outOfStockCount: count,
        unclassifiedCount: count,
        alerts: z
          .array(
            z.strictObject({
              variantId: identifier,
              productId: identifier,
              available: count,
            }),
          )
          .max(10),
      })
      .optional(),
    orders: z
      .strictObject({
        totalApplicableOrders: count,
        countsByStatus: z.strictObject({ CONFIRMED: count }),
        activity: z
          .array(z.strictObject({ date: z.iso.date(), count }))
          .length(7)
          .or(
            z.array(z.strictObject({ date: z.iso.date(), count })).length(30),
          ),
        applicableOrderValue: money,
        collectedPaymentValue: unavailableValue.refine(
          (value) => value.reason === 'NO_SETTLEMENT_LEDGER',
        ),
        recent: z
          .array(
            z.strictObject({
              orderId: identifier,
              status: z.literal('CONFIRMED'),
              placedAt: instant,
              totalMinor: count.nullable(),
            }),
          )
          .max(10),
      })
      .optional(),
    promotions: z
      .strictObject({ activeBanners: count, inactiveBanners: count })
      .optional(),
  }),
});

export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;
