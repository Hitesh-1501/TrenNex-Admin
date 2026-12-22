/** Synthetic visual fixtures only. This module is excluded from the production entry. */
export class OrderFailure extends Error {
  constructor(public readonly kind: string) {
    super(kind);
  }
}
export const orderMessage = () => 'Synthetic order request unavailable.';
export const orderReadMessage = () => 'Synthetic order read unavailable.';

const orderA = {
  id: 'ord_visual_1',
  orderNumber: 'TNX-VISUAL-2026-VERY-LONG-ORDER-NUMBER-000001',
  status: 'CONFIRMED',
  schemaVersion: 2,
  placedAt: '2026-12-20T10:00:00.000Z',
  totalMinor: 170910,
  currency: 'INR',
  itemCount: 1,
  revision: 0,
} as const;
const orderB = {
  id: 'ord_visual_2',
  orderNumber: 'TNX-VISUAL-2026-000002',
  status: 'PACKED',
  schemaVersion: 1,
  placedAt: '2026-12-19T10:00:00.000Z',
  totalMinor: null,
  currency: 'INR',
  itemCount: null,
  revision: 1,
} as const;
let packed = false;
let lastOperationId = '';
const current = () =>
  packed ? { ...orderA, status: 'PACKED' as const, revision: 1 } : orderA;
export async function listOrders(request: {
  status?: string;
  cursor?: string;
}) {
  const items = request.cursor ? [orderB] : [current()];
  return {
    schemaVersion: 1 as const,
    result: {
      items: items.filter(
        (item) => !request.status || item.status === request.status,
      ),
      nextCursor: request.cursor ? null : 'visual-page-2',
    },
  };
}
export async function getOrder(orderId: string) {
  if (orderId !== orderA.id && orderId !== orderB.id)
    throw new OrderFailure('not-found');
  const order = orderId === orderA.id ? current() : orderB;
  return {
    schemaVersion: 1 as const,
    result: {
      order: {
        ...order,
        userId: 'synthetic-customer',
        subtotalMinor: orderId === orderA.id ? 189900 : null,
        discountMinor: orderId === orderA.id ? 160000 : null,
        shippingMinor: 0,
        taxMinor: 0,
        paymentMethod: 'COD' as const,
        couponDiscountMinor: orderId === orderA.id ? 0 : null,
        promotionDiscountMinor: orderId === orderA.id ? 18990 : null,
        shippingAddress: {
          flatNo: 'Unit 12',
          address: 'Synthetic street and long address details '.repeat(6),
          placeName: 'Fixture City',
          addressType: 'Home',
        },
        recipient: { name: 'Synthetic Customer', phone: null },
        updatedAt: '2026-12-20T11:00:00.000Z',
      },
      items: [
        {
          id: 'item_visual',
          productId: 'prd_visual',
          variantId: 'var_visual',
          sku: 'VISUAL-1',
          name: 'Synthetic purchased product with a deliberately long historical name '.repeat(
            3,
          ),
          variantName: 'Sample variant',
          quantity: 1,
          unitPriceMinor: 189900,
          unitMrpMinor: 349900,
          lineTotalMinor: 170910,
          imageUrl: null,
        },
      ],
      allowedActions:
        order.status === 'CONFIRMED' ? ['MARK_PACKED' as const] : [],
      readOnlyReason:
        order.status === 'CONFIRMED' ? null : ('ORDER_NOT_ELIGIBLE' as const),
    },
  };
}
export async function listOrderEvents(request: { orderId: string }) {
  return {
    schemaVersion: 1 as const,
    result: {
      events:
        request.orderId === orderA.id && packed
          ? [
              {
                eventId: `evt_${'a'.repeat(32)}`,
                orderId: orderA.id,
                sequence: 1,
                type: 'PACKED' as const,
                summaryCode: 'ORDER_PACKED' as const,
                occurredAt: '2026-12-20T11:00:00.000Z',
              },
            ]
          : [],
      nextCursor: null,
    },
  };
}
export async function transitionOrder(request: { operationId: string }) {
  lastOperationId = request.operationId;
  packed = true;
  return {
    schemaVersion: 1 as const,
    result: {
      orderId: orderA.id,
      revision: 1,
      status: 'PACKED' as const,
      eventId: `evt_${'a'.repeat(32)}`,
    },
  };
}
export async function reconcileOrderOperation(operationId: string) {
  return {
    schemaVersion: 1 as const,
    result:
      operationId === lastOperationId && packed
        ? {
            state: 'COMMITTED' as const,
            result: {
              orderId: orderA.id,
              revision: 1,
              status: 'PACKED' as const,
              eventId: `evt_${'a'.repeat(32)}`,
            },
          }
        : { state: 'UNCONFIRMED' as const, result: null },
  };
}
