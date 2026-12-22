import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOrder,
  listOrderEvents,
  listOrders,
  orderMessage,
  orderReadMessage,
  OrderFailure,
  reconcileOrderOperation,
  transitionOrder,
} from '../services/orders.service';

const mock = vi.hoisted(() => ({
  callable: vi.fn(),
  requests: [] as unknown[],
  response: {} as Record<string, unknown>,
  error: null as unknown,
}));
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: async () => ({
    functions: {},
    sdk: {
      httpsCallable: (...args: unknown[]) => {
        mock.callable(...args);
        return async (request: unknown) => {
          mock.requests.push(request);
          if (mock.error) throw mock.error;
          return { data: mock.response[String(args[1])] };
        };
      },
    },
  }),
}));
const row = {
  id: 'ord_1',
  orderNumber: 'TNX-1',
  status: 'CONFIRMED',
  schemaVersion: 2,
  placedAt: '2026-12-20T10:00:00.000Z',
  totalMinor: 800,
  currency: 'INR',
  itemCount: 1,
  revision: 0,
};
const result = {
  orderId: 'ord_1',
  revision: 1,
  status: 'PACKED',
  eventId: `evt_${'a'.repeat(32)}`,
};
beforeEach(() => {
  mock.callable.mockClear();
  mock.requests = [];
  mock.error = null;
  mock.response = {
    listAdminOrders: {
      schemaVersion: 1,
      result: { items: [row], nextCursor: null },
    },
    getAdminOrder: {
      schemaVersion: 1,
      result: {
        order: {
          ...row,
          userId: 'user_1',
          subtotalMinor: 1000,
          discountMinor: 200,
          shippingMinor: 0,
          taxMinor: 0,
          paymentMethod: 'COD',
          couponDiscountMinor: 200,
          promotionDiscountMinor: 0,
          shippingAddress: null,
          recipient: null,
          updatedAt: null,
        },
        items: [
          {
            id: 'item_1',
            productId: 'prd_1',
            variantId: 'var_1',
            sku: 'SKU-1',
            name: 'Test product',
            variantName: null,
            quantity: 1,
            unitPriceMinor: 1000,
            unitMrpMinor: 1200,
            lineTotalMinor: 800,
            imageUrl: null,
          },
        ],
        allowedActions: [],
        readOnlyReason: 'ORDER_NOT_ELIGIBLE',
      },
    },
    listAdminOrderEvents: {
      schemaVersion: 1,
      result: { events: [], nextCursor: null },
    },
    transitionAdminOrder: { schemaVersion: 1, result },
    reconcileAdminOrderOperation: {
      schemaVersion: 1,
      result: { state: 'COMMITTED', result },
    },
  };
});
describe('trusted order callable wrappers', () => {
  it('uses the five exact names and validated payloads', async () => {
    await listOrders({
      status: 'CONFIRMED',
      limit: 25,
      cursor: 'opaque-token',
    });
    await getOrder('ord_1');
    await listOrderEvents({ orderId: 'ord_1', limit: 25 });
    await transitionOrder({
      orderId: 'ord_1',
      action: 'MARK_PACKED',
      expectedRevision: 0,
      operationId: 'op_1234567890',
    });
    await reconcileOrderOperation('op_1234567890');
    expect(mock.callable.mock.calls.map((call) => call[1])).toEqual([
      'listAdminOrders',
      'getAdminOrder',
      'listAdminOrderEvents',
      'transitionAdminOrder',
      'reconcileAdminOrderOperation',
    ]);
    expect(mock.callable.mock.calls[0][2]).toEqual({ timeout: 60000 });
    expect(mock.requests).toEqual([
      { status: 'CONFIRMED', limit: 25, cursor: 'opaque-token' },
      { orderId: 'ord_1' },
      { orderId: 'ord_1', limit: 25 },
      {
        orderId: 'ord_1',
        action: 'MARK_PACKED',
        expectedRevision: 0,
        operationId: 'op_1234567890',
      },
      { operationId: 'op_1234567890' },
    ]);
  });
  it('rejects unsupported requests and malformed or mismatched responses', async () => {
    await expect(listOrders({ limit: 26 })).rejects.toMatchObject({
      kind: 'validation',
    });
    expect(mock.callable).not.toHaveBeenCalled();
    mock.response.listAdminOrders = {
      schemaVersion: 3,
      result: { items: [], nextCursor: null },
    };
    await expect(listOrders({})).rejects.toMatchObject({
      kind: 'invalid-response',
    });
    await expect(getOrder('ord_other')).rejects.toMatchObject({
      kind: 'invalid-response',
    });
    mock.response.transitionAdminOrder = {
      schemaVersion: 1,
      result: { ...result, revision: 2 },
    };
    await expect(
      transitionOrder({
        orderId: 'ord_1',
        action: 'MARK_PACKED',
        expectedRevision: 0,
        operationId: 'op_1234567890',
      }),
    ).rejects.toMatchObject({ kind: 'invalid-response' });
  });
  it('returns only fixed safe messages and classifies authorization failures', async () => {
    mock.error = {
      code: 'functions/permission-denied',
      message: 'Private address',
    };
    await expect(listOrders({})).rejects.toMatchObject({ kind: 'denied' });
    expect(orderMessage(new OrderFailure('denied'))).not.toContain(
      'Private address',
    );
    mock.error = { code: 'functions/unavailable', stack: 'secret stack' };
    await expect(listOrders({})).rejects.toMatchObject({ kind: 'uncertain' });
    expect(orderMessage(mock.error)).not.toContain('secret stack');
  });
  it('keeps read failures separate from mutation recovery wording', () => {
    expect(orderReadMessage(new OrderFailure('uncertain'))).toBe(
      'Could not load order data. Try again later.',
    );
    expect(orderReadMessage(new OrderFailure('invalid-response'))).toBe(
      'The service returned order data that did not match the approved contract.',
    );
    expect(orderReadMessage(new OrderFailure('not-found'))).toBe(
      'Order data is unavailable. Try again later.',
    );
    expect(orderReadMessage({ message: 'Private address' })).not.toContain(
      'Private address',
    );
    expect(orderReadMessage(new OrderFailure('uncertain'))).not.toMatch(
      /operation|unconfirmed|trusted status/i,
    );
    expect(orderMessage(new OrderFailure('uncertain'))).toContain(
      'operation outcome is unconfirmed',
    );
  });
  it('rejects a response delivered after query cancellation', async () => {
    const controller = new AbortController();
    const promise = listOrders({}, controller.signal);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ kind: 'uncertain' });
  });
});
