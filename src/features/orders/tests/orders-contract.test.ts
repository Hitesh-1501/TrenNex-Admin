import { describe, expect, it } from 'vitest';
import {
  orderDetailResponseSchema,
  orderEventsResponseSchema,
  orderListRequestSchema,
  orderListResponseSchema,
  orderReconciliationResponseSchema,
  orderTransitionRequestSchema,
  orderTransitionResponseSchema,
} from '../schemas/orders.schema';
import {
  applyOrderRecovery,
  beginOrderAttempt,
  sameOrderAttempt,
} from '../utils/order-attempt';

const row = {
  id: 'ord_1',
  orderNumber: 'TNX-2026-1',
  status: 'CONFIRMED',
  schemaVersion: 1,
  placedAt: '2026-12-20T10:00:00.000Z',
  totalMinor: 189900,
  currency: 'INR',
  itemCount: 1,
  revision: 0,
};
const item = {
  id: 'item_1',
  productId: 'prd_1',
  variantId: 'var_1',
  sku: 'SAREE-1',
  name: 'Test Saree',
  variantName: null,
  quantity: 1,
  unitPriceMinor: 189900,
  unitMrpMinor: 349900,
  lineTotalMinor: 189900,
  imageUrl: null,
};
const detail = {
  schemaVersion: 1,
  result: {
    order: {
      ...row,
      userId: 'customer_1',
      subtotalMinor: 189900,
      discountMinor: 160000,
      shippingMinor: 0,
      taxMinor: 0,
      paymentMethod: 'COD',
      couponDiscountMinor: null,
      promotionDiscountMinor: null,
      shippingAddress: {
        address: 'Test address',
        flatNo: null,
        placeName: null,
        addressType: null,
      },
      recipient: { name: 'Test customer', phone: null },
      updatedAt: '2026-12-20T10:01:00.000Z',
    },
    items: [item],
    allowedActions: ['MARK_PACKED'],
    readOnlyReason: null,
  },
};
const committed = {
  schemaVersion: 1,
  result: {
    state: 'COMMITTED',
    result: {
      orderId: 'ord_1',
      revision: 1,
      status: 'PACKED',
      eventId: `evt_${'a'.repeat(32)}`,
    },
  },
};

describe('C7 order contracts', () => {
  it('accepts bounded v1/v2 rows and nullable legacy values without inventing data', () => {
    const response = {
      schemaVersion: 1,
      result: {
        items: [
          row,
          {
            ...row,
            id: 'ord_2',
            schemaVersion: 2,
            totalMinor: null,
            itemCount: null,
          },
        ],
        nextCursor: null,
      },
    };
    expect(orderListResponseSchema.parse(response)).toEqual(response);
    expect(orderDetailResponseSchema.parse(detail)).toEqual(detail);
    const readOnly = {
      schemaVersion: 1,
      result: {
        ...detail.result,
        order: {
          ...detail.result.order,
          schemaVersion: 2,
          totalMinor: null,
          shippingAddress: null,
          recipient: null,
        },
        items: [],
        allowedActions: [],
        readOnlyReason: 'ORDER_NOT_ELIGIBLE',
      },
    };
    expect(orderDetailResponseSchema.safeParse(readOnly).success).toBe(true);
  });
  it('rejects malformed values, unknown states and unsupported schemas', () => {
    for (const change of [
      { schemaVersion: 3 },
      { status: 'DELIVERED' },
      { revision: -1 },
      { totalMinor: Number.MAX_SAFE_INTEGER + 1 },
      { placedAt: '2026-02-30T10:00:00Z' },
      { id: 'bad/path' },
    ]) {
      expect(
        orderListResponseSchema.safeParse({
          schemaVersion: 1,
          result: { items: [{ ...row, ...change }], nextCursor: null },
        }).success,
      ).toBe(false);
    }
    expect(
      orderDetailResponseSchema.safeParse({
        ...detail,
        result: {
          ...detail.result,
          order: {
            ...detail.result.order,
            customerEmail: 'private@example.test',
          },
        },
      }).success,
    ).toBe(false);
    expect(
      orderDetailResponseSchema.safeParse({
        ...detail,
        result: {
          ...detail.result,
          items: [{ ...item, quantity: 0 }],
        },
      }).success,
    ).toBe(false);
  });
  it('validates supported filters, opaque cursors and bounded event pages', () => {
    expect(
      orderListRequestSchema.safeParse({
        status: 'PACKED',
        limit: 25,
        cursor: 'opaque-token',
        placedFrom: '2026-01-01T00:00:00Z',
        placedBefore: '2026-02-01T00:00:00Z',
      }).success,
    ).toBe(true);
    for (const request of [
      { status: 'CANCELLED' },
      { limit: 26 },
      { cursor: 'x' },
      { placedFrom: '2026-01-01T00:00:00Z' },
      {
        placedFrom: '2026-02-01T00:00:00Z',
        placedBefore: '2026-01-01T00:00:00Z',
      },
    ])
      expect(orderListRequestSchema.safeParse(request).success).toBe(false);
    const event = {
      eventId: `evt_${'a'.repeat(32)}`,
      orderId: 'ord_1',
      sequence: 1,
      type: 'PACKED',
      summaryCode: 'ORDER_PACKED',
      occurredAt: '2026-12-20T10:02:00.000Z',
    };
    expect(
      orderEventsResponseSchema.safeParse({
        schemaVersion: 1,
        result: { events: [event], nextCursor: null },
      }).success,
    ).toBe(true);
    expect(
      orderEventsResponseSchema.safeParse({
        schemaVersion: 1,
        result: { events: [{ ...event, type: 'DELIVERED' }], nextCursor: null },
      }).success,
    ).toBe(false);
  });
  it('preserves exact packing identity and treats UNCONFIRMED as pending', () => {
    const request = {
      orderId: 'ord_1',
      action: 'MARK_PACKED' as const,
      expectedRevision: 0,
      operationId: 'op_1234567890',
    };
    expect(orderTransitionRequestSchema.parse(request)).toEqual(request);
    expect(
      orderTransitionRequestSchema.safeParse({ ...request, action: 'DELIVER' })
        .success,
    ).toBe(false);
    expect(
      orderTransitionResponseSchema.safeParse({
        schemaVersion: 1,
        result: committed.result.result,
      }).success,
    ).toBe(true);
    expect(orderReconciliationResponseSchema.safeParse(committed).success).toBe(
      true,
    );
    const attempt = beginOrderAttempt(request);
    expect(sameOrderAttempt(attempt, { ...request })).toBe(true);
    expect(
      sameOrderAttempt(attempt, { ...request, operationId: 'op_9999999999' }),
    ).toBe(false);
    expect(sameOrderAttempt(attempt, { ...request, orderId: 'ord_2' })).toBe(
      false,
    );
    expect(sameOrderAttempt(attempt, { ...request, expectedRevision: 1 })).toBe(
      false,
    );
    expect(
      applyOrderRecovery(attempt, {
        schemaVersion: 1,
        result: { state: 'UNCONFIRMED', result: null },
      }),
    ).toEqual({ state: 'PENDING', attempt });
    expect(applyOrderRecovery(attempt, committed).state).toBe('COMMITTED');
    expect(() =>
      applyOrderRecovery(attempt, {
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          result: { ...committed.result.result, orderId: 'ord_other' },
        },
      }),
    ).toThrow();
    expect(() =>
      applyOrderRecovery(attempt, {
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          result: { ...committed.result.result, revision: 2 },
        },
      }),
    ).toThrow();
  });
});
