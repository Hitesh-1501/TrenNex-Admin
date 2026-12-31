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
    'UNVERIFIED_ORDER_INTEGRITY',
    'METRICS_UNAVAILABLE',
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

const dashboardResponseV2Schema = z.strictObject({
  schemaVersion: z.literal(2),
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
        totalPlacedOrders: count,
        cancelledOrders: count,
        nonCancelledOrders: count,
        cohortIntegrity: z.literal('QUERY_MATCHED_UNVERIFIED'),
        activity: z
          .array(z.strictObject({ date: z.iso.date(), count }))
          .length(7)
          .or(
            z.array(z.strictObject({ date: z.iso.date(), count })).length(30),
          ),
        placedOrderValue: money,
        nonCancelledOrderValue: money,
        collectedPaymentValue: unavailableValue.refine(
          (value) => value.reason === 'NO_SETTLEMENT_LEDGER',
        ),
        recent: z
          .array(
            z.strictObject({
              orderId: identifier,
              status: z.enum([
                'CONFIRMED',
                'PACKED',
                'SHIPPED',
                'IN_TRANSIT',
                'OUT_FOR_DELIVERY',
                'DELIVERY_EXCEPTION',
                'DELIVERED',
                'CANCELLED',
              ]),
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

const orderV2 = dashboardResponseV2Schema.shape.sections.shape.orders.unwrap();
const orderV3 = z.strictObject({
  integrityState: z.enum([
    'UNINITIALIZED',
    'INITIALIZING',
    'VERIFIED_COMPLETE',
    'VERIFIED_AS_OF',
    'PENDING_CONTRIBUTIONS',
    'RECONCILIATION_REQUIRED',
    'INVALID',
    'METRICS_UNAVAILABLE',
  ]),
  generation: identifier.nullable(),
  verifiedAsOf: instant.nullable(),
  coverageBoundary: instant.nullable(),
  pendingContributions: count.nullable(),
  totalPlacedOrders: count.nullable(),
  cancelledOrders: count.nullable(),
  nonCancelledOrders: count.nullable(),
  activity: orderV2.shape.activity.nullable(),
  placedOrderValue: money,
  cancelledPlacedValue: money,
  nonCancelledOrderValue: money,
  collectedPaymentValue: orderV2.shape.collectedPaymentValue,
  recent: orderV2.shape.recent,
});
const dashboardResponseV3Schema = z.strictObject({
  ...dashboardResponseV2Schema.shape,
  schemaVersion: z.literal(3),
  sections: z.strictObject({
    ...dashboardResponseV2Schema.shape.sections.shape,
    orders: orderV3.optional(),
  }),
});

export const dashboardResponseSchema = z.discriminatedUnion('schemaVersion', [
  dashboardResponseV2Schema,
  dashboardResponseV3Schema,
]);

export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;
export type DashboardResponseV2 = z.infer<typeof dashboardResponseV2Schema>;
