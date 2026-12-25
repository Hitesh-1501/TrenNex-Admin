import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} from 'firebase/functions';
import {
  getOrder,
  listOrderEvents,
  listOrders,
  reconcileOrderOperation,
  reconcileOrderResolution,
  resolveOrder,
  transitionOrder,
} from '../services/orders.service';
import { applyOrderRecovery, beginOrderAttempt } from '../utils/order-attempt';

let functions: ReturnType<typeof getFunctions>;
let dropCommittedResponse = false;
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: async () => ({
    functions,
    sdk: {
      httpsCallable: (
        instance: Parameters<typeof httpsCallable>[0],
        name: string,
        options: Parameters<typeof httpsCallable>[2],
      ) => {
        const actual = httpsCallable(instance, name, options);
        return async (data: unknown) => {
          const result = await actual(data);
          if (name === 'transitionAdminOrder' && dropCommittedResponse) {
            dropCommittedResponse = false;
            throw { code: 'functions/unavailable' };
          }
          return result;
        };
      },
    },
  }),
}));

const mode = process.env.TRENNEX_TEST_MODE;
const fixture = {
  adminEmail: process.env.TRENNEX_TEST_ADMIN_EMAIL,
  customerEmail: process.env.TRENNEX_TEST_CUSTOMER_EMAIL,
  password: process.env.TRENNEX_TEST_PASSWORD,
  v1: process.env.TRENNEX_TEST_V1,
  v1Other: process.env.TRENNEX_TEST_V1_OTHER,
  v2: process.env.TRENNEX_TEST_V2,
};
let app: ReturnType<typeof initializeApp>;
let auth: ReturnType<typeof initializeAuth>;

beforeAll(() => {
  if (process.env.TRENNEX_WEB_EMULATOR_TEST !== '1') return;
  if (
    process.env.TRENNEX_WEB_EMULATOR_TEST !== '1' ||
    process.env.GCLOUD_PROJECT !== 'demo-trennex' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
    !Object.values(fixture).every(Boolean)
  )
    throw new Error('Guarded demo-trennex emulator configuration is required.');
  app = initializeApp(
    {
      projectId: 'demo-trennex',
      apiKey: 'demo-trennex',
      authDomain: 'demo-trennex.firebaseapp.com',
      appId: '1:123:web:demo',
    },
    `orders-emulator-${mode}`,
  );
  auth = initializeAuth(app, { persistence: inMemoryPersistence });
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  functions = getFunctions(app, 'asia-south1');
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
});
afterAll(async () => {
  if (app) await deleteApp(app);
});

describe('real Web SDK and Orders service on guarded demo emulators', () => {
  it.skipIf(
    process.env.TRENNEX_WEB_EMULATOR_TEST !== '1' || mode !== 'authorized',
  )('validates list, detail, mutation and recovery responses', async () => {
    await signInWithEmailAndPassword(
      auth,
      fixture.adminEmail!,
      fixture.password!,
    );
    const first = await listOrders({ limit: 1 });
    expect(first.result.items).toHaveLength(1);
    expect(first.result.nextCursor).toBeTruthy();
    const second = await listOrders({
      limit: 1,
      cursor: first.result.nextCursor!,
    });
    expect(second.result.items[0].id).not.toBe(first.result.items[0].id);
    const confirmed = await listOrders({ status: 'CONFIRMED' });
    expect(new Set(confirmed.result.items.map((item) => item.id))).toEqual(
      new Set([fixture.v1, fixture.v1Other, fixture.v2]),
    );
    const now = Date.now();
    const dated = await listOrders({
      placedFrom: new Date(now - 86_400_000).toISOString(),
      placedBefore: new Date(now + 86_400_000).toISOString(),
    });
    expect(dated.result.items).toHaveLength(3);
    const old = await getOrder(fixture.v1!);
    const modern = await getOrder(fixture.v2!);
    expect(old.result.order.schemaVersion).toBe(1);
    expect(modern.result.order.schemaVersion).toBe(2);
    expect(modern.result.order.totalMinor).toBe(800);
    expect(modern.result.items[0]).not.toHaveProperty('discountMinor');
    expect(modern.result.order.recipient?.name).toBe('Synthetic customer');
    expect(modern.result.allowedActions).toEqual([
      'MARK_PACKED',
      'CANCEL_ORDER',
    ]);
    const normal = {
      orderId: fixture.v2!,
      action: 'MARK_PACKED' as const,
      expectedRevision: 0,
      operationId: `web-normal-${fixture.v2}`,
    };
    const packed = await transitionOrder(normal);
    expect(packed.result).toMatchObject({
      orderId: fixture.v2,
      revision: 1,
      status: 'PACKED',
    });
    expect((await transitionOrder(normal)).result).toEqual(packed.result);
    expect((await reconcileOrderOperation(normal.operationId)).result).toEqual({
      state: 'COMMITTED',
      result: packed.result,
    });
    expect((await getOrder(fixture.v2!)).result.order.status).toBe('PACKED');
    expect(
      (await listOrderEvents({ orderId: fixture.v2! })).result.events,
    ).toHaveLength(1);
    expect(
      (await listOrders({ status: 'PACKED' })).result.items.some(
        (item) => item.id === fixture.v2,
      ),
    ).toBe(true);
    await expect(
      transitionOrder({ ...normal, operationId: `web-stale-${fixture.v2}` }),
    ).rejects.toMatchObject({
      kind: expect.stringMatching(/^(conflict|restricted)$/),
    });
    const progression = [
      ['MARK_SHIPPED', 'SHIPPED'],
      ['MARK_IN_TRANSIT', 'IN_TRANSIT'],
      ['MARK_OUT_FOR_DELIVERY', 'OUT_FOR_DELIVERY'],
      ['MARK_DELIVERED', 'DELIVERED'],
    ] as const;
    for (const [index, [action, status]] of progression.entries()) {
      const current = await getOrder(fixture.v2!);
      expect(current.result.allowedActions).toEqual(
        index === 0 ? [action, 'CANCEL_ORDER'] : [action],
      );
      const request = {
        orderId: fixture.v2!,
        action,
        expectedRevision: index + 1,
        operationId: `web-${status}-${fixture.v2}`,
      };
      const changed = await transitionOrder(request);
      expect(changed.result).toMatchObject({ status, revision: index + 2 });
      expect((await transitionOrder(request)).result).toEqual(changed.result);
      expect(
        (await reconcileOrderOperation(request.operationId)).result,
      ).toEqual({
        state: 'COMMITTED',
        result: changed.result,
      });
      const detail = await getOrder(fixture.v2!);
      expect(detail.result.order.status).toBe(status);
      expect(detail.result.order.shipment?.simulated).toBe(true);
      expect(detail.result.order.shipment?.status).toBe(status);
    }
    expect((await getOrder(fixture.v2!)).result.allowedActions).toEqual([]);
    expect(
      (await listOrderEvents({ orderId: fixture.v2! })).result.events.map(
        (event) => event.sequence,
      ),
    ).toEqual([5, 4, 3, 2, 1]);
    const lost = beginOrderAttempt({
      orderId: fixture.v1!,
      action: 'MARK_PACKED',
      expectedRevision: 0,
      operationId: `web-lost-${fixture.v1}`,
    });
    dropCommittedResponse = true;
    await expect(transitionOrder(lost.request)).rejects.toMatchObject({
      kind: 'uncertain',
    });
    const recovered = applyOrderRecovery(
      lost,
      await reconcileOrderOperation(lost.request.operationId),
    );
    expect(recovered.state).toBe('COMMITTED');
    if (recovered.state === 'COMMITTED')
      expect(recovered.result).toMatchObject({
        orderId: fixture.v1,
        revision: 1,
        status: 'PACKED',
      });
    expect(
      (await listOrderEvents({ orderId: fixture.v1! })).result.events,
    ).toHaveLength(1);
    const cancellation = {
      orderId: fixture.v1Other!,
      action: 'CANCEL_ORDER' as const,
      expectedRevision: 0,
      operationId: `web-cancel-${fixture.v1Other}`,
      reasonCode: 'UNFULFILLABLE' as const,
    };
    const cancelled = await resolveOrder(cancellation);
    expect(cancelled.result.status).toBe('CANCELLED');
    expect((await resolveOrder(cancellation)).result).toEqual(cancelled.result);
    expect(
      (await reconcileOrderResolution(cancellation.operationId)).result,
    ).toEqual({
      state: 'COMMITTED',
      result: cancelled.result,
    });
    const cancelledDetail = await getOrder(fixture.v1Other!);
    expect(cancelledDetail.result.order.status).toBe('CANCELLED');
    expect(cancelledDetail.result.order.simulatedRefund?.status).toBe(
      'NOT_APPLICABLE_UNPAID_COD',
    );
    expect(
      (await listOrders({ status: 'CANCELLED' })).result.items.some(
        (item) => item.id === fixture.v1Other,
      ),
    ).toBe(true);
    await signOut(auth);
    await signInWithEmailAndPassword(
      auth,
      fixture.customerEmail!,
      fixture.password!,
    );
    await expect(listOrders({})).rejects.toMatchObject({ kind: 'denied' });
    await expect(getOrder(fixture.v1!)).rejects.toMatchObject({
      kind: 'denied',
    });
    await signOut(auth);
  });
  it.skipIf(
    process.env.TRENNEX_WEB_EMULATOR_TEST !== '1' || mode !== 'revoked',
  )(
    'rejects a revoked orders grant through the real callable service',
    async () => {
      await signInWithEmailAndPassword(
        auth,
        fixture.adminEmail!,
        fixture.password!,
      );
      await expect(listOrders({})).rejects.toMatchObject({ kind: 'denied' });
      await expect(getOrder(fixture.v2!)).rejects.toMatchObject({
        kind: 'denied',
      });
      await expect(
        reconcileOrderOperation(`web-normal-${fixture.v2}`),
      ).rejects.toMatchObject({ kind: 'denied' });
      await expect(
        transitionOrder({
          orderId: fixture.v1Other!,
          action: 'MARK_PACKED',
          expectedRevision: 0,
          operationId: `web-revoked-${fixture.v1Other}`,
        }),
      ).rejects.toMatchObject({ kind: 'denied' });
      await signOut(auth);
    },
  );
});
