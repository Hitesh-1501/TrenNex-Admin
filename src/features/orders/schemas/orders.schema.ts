import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const operationId = z.string().regex(/^[A-Za-z0-9_-]{10,128}$/);
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const positive = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const revision = money;
const timestamp = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/)
  .refine(
    (value) =>
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 19) === value.slice(0, 19),
  );
const cursor = z.string().min(3).max(2048);
const envelope = <T extends z.ZodType>(result: T) =>
  z.strictObject({ schemaVersion: z.literal(1), result });
export const orderStatusSchema = z.enum([
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);
export const orderActionSchema = z.enum([
  'MARK_PACKED',
  'MARK_SHIPPED',
  'MARK_IN_TRANSIT',
  'MARK_OUT_FOR_DELIVERY',
  'MARK_DELIVERED',
]);
export type OrderAction = z.infer<typeof orderActionSchema>;
export const orderResolutionActionSchema = z.enum([
  'CANCEL_ORDER',
  'APPROVE_RETURN',
  'REJECT_RETURN',
  'CONFIRM_RETURN',
]);
export type OrderResolutionAction = z.infer<typeof orderResolutionActionSchema>;
export const orderAllowedActionSchema = z.union([
  orderActionSchema,
  orderResolutionActionSchema,
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderListRequestSchema = z
  .strictObject({
    status: orderStatusSchema.optional(),
    returnState: z
      .enum(['REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED'])
      .optional(),
    placedFrom: timestamp.optional(),
    placedBefore: timestamp.optional(),
    limit: z.number().int().min(1).max(25).optional(),
    cursor: cursor.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status && value.returnState)
      ctx.addIssue({ code: 'custom', message: 'Choose one lifecycle filter.' });
    if (Boolean(value.placedFrom) !== Boolean(value.placedBefore)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Both date bounds are required.',
      });
    } else if (value.placedFrom && value.placedBefore) {
      const duration =
        Date.parse(value.placedBefore) - Date.parse(value.placedFrom);
      if (duration <= 0 || duration > 366 * 86_400_000)
        ctx.addIssue({ code: 'custom', message: 'Date range is invalid.' });
    }
  });
export const orderDetailRequestSchema = z.strictObject({ orderId: id });
export const orderEventsRequestSchema = z.strictObject({
  orderId: id,
  limit: z.number().int().min(1).max(25).optional(),
  cursor: cursor.optional(),
});
export const orderTransitionRequestSchema = z.strictObject({
  orderId: id,
  action: orderActionSchema,
  expectedRevision: revision,
  operationId,
});
export const orderReconciliationRequestSchema = z.strictObject({ operationId });
export const orderResolutionRequestSchema = z.discriminatedUnion('action', [
  z.strictObject({
    orderId: id,
    action: z.literal('CANCEL_ORDER'),
    expectedRevision: revision,
    operationId,
    reasonCode: z.enum([
      'CHANGED_MIND',
      'ORDER_MISTAKE',
      'OTHER',
      'DAMAGED',
      'WRONG_ITEM',
      'NOT_AS_DESCRIBED',
      'UNFULFILLABLE',
      'INELIGIBLE',
    ]),
  }),
  z.strictObject({
    orderId: id,
    action: z.literal('APPROVE_RETURN'),
    expectedRevision: revision,
    operationId,
  }),
  z.strictObject({
    orderId: id,
    action: z.literal('REJECT_RETURN'),
    expectedRevision: revision,
    operationId,
    reasonCode: z.enum([
      'CHANGED_MIND',
      'ORDER_MISTAKE',
      'OTHER',
      'DAMAGED',
      'WRONG_ITEM',
      'NOT_AS_DESCRIBED',
      'UNFULFILLABLE',
      'INELIGIBLE',
    ]),
  }),
  z.strictObject({
    orderId: id,
    action: z.literal('CONFIRM_RETURN'),
    expectedRevision: revision,
    operationId,
    disposition: z.enum(['RESTOCKABLE', 'NON_RESTOCKABLE']),
  }),
]);

export const orderSummarySchema = z.strictObject({
  id,
  orderNumber: z.string().regex(/^TNX-[A-Z0-9-]{1,96}$/),
  status: orderStatusSchema,
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  placedAt: timestamp,
  totalMinor: money.nullable(),
  currency: z.literal('INR'),
  itemCount: positive.nullable(),
  revision,
});
export const purchasedItemSchema = z.strictObject({
  id,
  productId: id,
  variantId: id,
  sku: z
    .string()
    .min(1)
    .max(100)
    .refine((value) => value.trim().length > 0),
  name: z
    .string()
    .min(1)
    .max(200)
    .refine((value) => value.trim().length > 0),
  variantName: z.string().max(200).nullable(),
  quantity: positive,
  unitPriceMinor: money,
  unitMrpMinor: money,
  lineTotalMinor: money,
  imageUrl: z.string().max(2048).nullable(),
});
const shippingAddress = z.strictObject({
  address: z
    .string()
    .min(1)
    .max(500)
    .refine((value) => value.trim().length > 0),
  flatNo: z.string().max(200).nullable(),
  placeName: z.string().max(200).nullable(),
  addressType: z.string().max(200).nullable(),
});
const recipient = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(120)
    .refine((value) => value.trim().length > 0),
  phone: z.string().max(20).nullable(),
});
const shipmentSchema = z.strictObject({
  schemaVersion: z.literal(1),
  simulated: z.literal(true),
  reference: z.string().regex(/^SIM-[A-F0-9]{16}$/),
  status: z.enum(['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED']),
  dispatchedAt: timestamp,
  deliveredAt: timestamp.nullable(),
});
export const orderDetailSchema = orderSummarySchema.extend({
  userId: id,
  subtotalMinor: money.nullable(),
  discountMinor: money.nullable(),
  shippingMinor: money.nullable(),
  taxMinor: money.nullable(),
  paymentMethod: z.literal('COD').nullable(),
  couponDiscountMinor: money.nullable(),
  promotionDiscountMinor: money.nullable(),
  shippingAddress: shippingAddress.nullable(),
  recipient: recipient.nullable(),
  updatedAt: timestamp.nullable(),
  shipment: shipmentSchema.optional(),
  cancellation: z
    .strictObject({
      cancelledAt: timestamp,
      reasonCode: z.string().max(40).nullable(),
    })
    .optional(),
  returnRequest: z
    .strictObject({
      state: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED']),
      requestedAt: timestamp.nullable(),
      decidedAt: timestamp.nullable(),
      receivedAt: timestamp.nullable(),
      reasonCode: z.string().max(40).nullable(),
      restocked: z.boolean(),
    })
    .optional(),
  simulatedRefund: z
    .strictObject({
      schemaVersion: z.literal(1),
      simulated: z.literal(true),
      id: z.string().regex(/^sim_[a-f0-9]{32}$/),
      status: z.enum([
        'NOT_APPLICABLE_UNPAID_COD',
        'UNAVAILABLE_COLLECTION_UNVERIFIED',
      ]),
      eligibleMinor: money,
      processedMinor: z.literal(0),
      currency: z.literal('INR'),
    })
    .optional(),
});
export const orderEventSchema = z
  .strictObject({
    eventId: id,
    orderId: id,
    sequence: positive,
    type: z.enum([
      'PACKED',
      'SHIPPED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'RETURN_REQUESTED',
      'RETURN_APPROVED',
      'RETURN_REJECTED',
      'RETURN_RECEIVED',
    ]),
    summaryCode: z.enum([
      'ORDER_PACKED',
      'ORDER_SHIPPED',
      'ORDER_IN_TRANSIT',
      'ORDER_OUT_FOR_DELIVERY',
      'ORDER_DELIVERED',
      'ORDER_CANCELLED',
      'ORDER_RETURN_REQUESTED',
      'ORDER_RETURN_APPROVED',
      'ORDER_RETURN_REJECTED',
      'ORDER_RETURN_RECEIVED',
    ]),
    occurredAt: timestamp,
  })
  .refine((value) => value.summaryCode === `ORDER_${value.type}`);

export const orderListResponseSchema = envelope(
  z.strictObject({
    items: z.array(orderSummarySchema).max(25),
    nextCursor: cursor.nullable(),
  }),
);
export const orderDetailResponseSchema = envelope(
  z
    .strictObject({
      order: orderDetailSchema,
      items: z.array(purchasedItemSchema).max(50),
      allowedActions: z.array(orderAllowedActionSchema).max(2),
      readOnlyReason: z.literal('ORDER_NOT_ELIGIBLE').nullable(),
    })
    .refine(
      (value) =>
        value.allowedActions.length > 0 === (value.readOnlyReason === null),
    ),
);
export const orderEventsResponseSchema = envelope(
  z.strictObject({
    events: z.array(orderEventSchema).max(25),
    nextCursor: cursor.nullable(),
  }),
);
export const orderTransitionResultSchema = z.strictObject({
  orderId: id,
  revision: positive,
  status: z.enum([
    'PACKED',
    'SHIPPED',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
  ]),
  eventId: z.string().regex(/^evt_[a-f0-9]{32}$/),
});
export const orderTransitionResponseSchema = envelope(
  orderTransitionResultSchema,
);
export const orderResolutionResultSchema = z.strictObject({
  orderId: id,
  revision: positive,
  status: orderStatusSchema,
  returnState: z
    .enum(['REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED'])
    .nullable(),
  eventId: z.string().regex(/^evt_[a-f0-9]{32}$/),
});
export const orderResolutionResponseSchema = envelope(
  orderResolutionResultSchema,
);
export const orderResolutionReconciliationSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({
      state: z.literal('COMMITTED'),
      result: orderResolutionResultSchema,
    }),
    z.strictObject({ state: z.literal('UNCONFIRMED'), result: z.null() }),
  ]),
);
export const orderReconciliationResponseSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({
      state: z.literal('COMMITTED'),
      result: orderTransitionResultSchema,
    }),
    z.strictObject({ state: z.literal('UNCONFIRMED'), result: z.null() }),
  ]),
);

export type OrderListRequest = z.infer<typeof orderListRequestSchema>;
export type OrderEventsRequest = z.infer<typeof orderEventsRequestSchema>;
export type OrderTransitionRequest = z.infer<
  typeof orderTransitionRequestSchema
>;
export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderResolutionRequest = z.infer<
  typeof orderResolutionRequestSchema
>;
