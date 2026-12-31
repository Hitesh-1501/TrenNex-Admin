import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { PermissionGate } from '@/routes/PermissionGate';
import { OrderListProvider } from '../context/OrderListContext';
import { OrderOperationProvider } from '../context/OrderOperationProvider';
import {
  OrderOperationContext,
  useOrderOperations,
} from '../context/order-operation-context';
import { OrdersPage } from '../pages/OrdersPage';
import { OrderDetailPage } from '../pages/OrderDetailPage';
import { OrderFailure } from '../services/orders.service';
import { beginOrderAttempt } from '../utils/order-attempt';
import {
  createOrderJournal,
  journalForAttempt,
  journalKey,
} from '../utils/order-recovery-journal';

const access = vi.hoisted(() => ({
  uid: 'admin-a' as string | null,
  status: 'authorized' as 'authorized' | 'denied',
  grantVersion: 1,
  scopes: ['orders'] as string[],
  list: vi.fn(),
  detail: vi.fn(),
  events: vi.fn(),
  transition: vi.fn(),
  reconcile: vi.fn(),
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    session: { user: access.uid ? { uid: access.uid } : null },
  }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state:
      access.status === 'authorized'
        ? {
            status: 'authorized',
            session: {
              uid: access.uid,
              grantVersion: access.grantVersion,
              scopes: access.scopes,
            },
          }
        : { status: 'denied', session: null },
    failClosed: vi.fn(),
  }),
  usePermission: (scope: string) =>
    access.status === 'authorized' && access.scopes.includes(scope),
  AccessDeniedPage: () => <p role="alert">Access denied</p>,
}));
vi.mock('../services/orders.service', () => ({
  OrderFailure: class extends Error {
    constructor(public kind: string) {
      super(kind);
    }
  },
  orderMessage: (error: { kind?: string }) =>
    error.kind === 'not-found'
      ? 'This order was not found.'
      : 'Order service unavailable.',
  orderReadMessage: (error: { kind?: string }) =>
    error.kind === 'not-found'
      ? 'Order data is unavailable. Try again later.'
      : error.kind === 'invalid-response'
        ? 'The service returned order data that did not match the approved contract.'
        : 'Could not load order data. Try again later.',
  listOrders: (...args: unknown[]) => access.list(...args),
  getOrder: (...args: unknown[]) => access.detail(...args),
  listOrderEvents: (...args: unknown[]) => access.events(...args),
  transitionOrder: (...args: unknown[]) => access.transition(...args),
  reconcileOrderOperation: (...args: unknown[]) => access.reconcile(...args),
}));

const row = {
  id: 'ord_1',
  orderNumber: 'TNX-2026-1',
  status: 'CONFIRMED',
  schemaVersion: 1,
  placedAt: '2026-12-20T10:00:00.000Z',
  totalMinor: 170910,
  currency: 'INR',
  itemCount: 1,
  revision: 0,
};
const detail = {
  schemaVersion: 1,
  result: {
    order: {
      ...row,
      userId: 'customer_1',
      subtotalMinor: 170910,
      discountMinor: 160000,
      shippingMinor: 0,
      taxMinor: 0,
      paymentMethod: 'COD',
      couponDiscountMinor: null,
      promotionDiscountMinor: null,
      shippingAddress: {
        address: 'A long historical address',
        flatNo: null,
        placeName: null,
        addressType: null,
      },
      recipient: { name: 'Test customer', phone: null },
      updatedAt: '2026-12-20T11:00:00.000Z',
    },
    items: [
      {
        id: 'item_1',
        productId: 'prd_1',
        variantId: 'var_1',
        sku: 'SAREE-1',
        name: 'Historical Saree',
        variantName: null,
        quantity: 1,
        unitPriceMinor: 170910,
        unitMrpMinor: 349900,
        lineTotalMinor: 170910,
        imageUrl: null,
      },
    ],
    allowedActions: ['MARK_PACKED'],
    readOnlyReason: null,
  },
};

function routeTree(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <DashboardQueryProvider>
        <OrderOperationProvider>
          <OrderListProvider>
            <Routes>
              <Route
                path="/orders"
                element={
                  <PermissionGate permission="orders">
                    <OrdersPage />
                  </PermissionGate>
                }
              />
              <Route
                path="/orders/:orderId"
                element={
                  <PermissionGate permission="orders">
                    <OrderDetailPage />
                  </PermissionGate>
                }
              />
            </Routes>
          </OrderListProvider>
        </OrderOperationProvider>
      </DashboardQueryProvider>
    </MemoryRouter>
  );
}
function renderRoute(path = '/orders') {
  const view = render(routeTree(path));
  return { ...view, refresh: () => view.rerender(routeTree(path)) };
}

beforeEach(() => {
  window.localStorage.clear();
  access.uid = 'admin-a';
  access.status = 'authorized';
  access.grantVersion = 1;
  access.scopes = ['orders'];
  access.list.mockReset().mockResolvedValue({
    schemaVersion: 1,
    result: { items: [row], nextCursor: null },
  });
  access.detail.mockReset().mockResolvedValue(detail);
  access.events.mockReset().mockResolvedValue({
    schemaVersion: 1,
    result: { events: [], nextCursor: null },
  });
  access.transition.mockReset().mockResolvedValue({
    schemaVersion: 1,
    result: {
      orderId: 'ord_1',
      revision: 1,
      status: 'PACKED',
      eventId: `evt_${'a'.repeat(32)}`,
    },
  });
  access.reconcile.mockReset().mockResolvedValue({
    schemaVersion: 1,
    result: { state: 'UNCONFIRMED', result: null },
  });
});

describe('C7.3.2 order listing', () => {
  it('renders only the supported summary projection and unavailable values', async () => {
    access.list.mockResolvedValue({
      schemaVersion: 1,
      result: {
        items: [{ ...row, totalMinor: null, itemCount: null }],
        nextCursor: null,
      },
    });
    renderRoute();
    expect(await screen.findByText('TNX-2026-1')).toBeInTheDocument();
    expect(screen.getAllByText('Unavailable')).toHaveLength(2);
    expect(screen.queryByText('Test customer')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /View details for TNX-2026-1/ }),
    ).toHaveAttribute('href', '/orders/ord_1');
  });
  it('rejects incomplete dates and applies supported UTC bounds without a request leak', async () => {
    renderRoute();
    await screen.findByText('TNX-2026-1');
    fireEvent.change(screen.getByLabelText('From (UTC)'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(screen.getByText('Enter an end date.')).toBeInTheDocument();
    expect(access.list).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText(/Through \(UTC\)/), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'PACKED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(access.list).toHaveBeenLastCalledWith(
        {
          limit: 25,
          status: 'PACKED',
          placedFrom: '2026-12-20T00:00:00.000Z',
          placedBefore: '2026-12-21T00:00:00.000Z',
        },
        expect.anything(),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() =>
      expect(access.list).toHaveBeenLastCalledWith(
        { limit: 25 },
        expect.anything(),
      ),
    );
  });
  it('navigates next and previous by opaque cursor and preserves list context on return', async () => {
    access.list.mockImplementation((request: { cursor?: string }) =>
      Promise.resolve({
        schemaVersion: 1,
        result: {
          items: [
            {
              ...row,
              id: request.cursor ? 'ord_2' : 'ord_1',
              orderNumber: request.cursor ? 'TNX-2026-2' : 'TNX-2026-1',
            },
          ],
          nextCursor: request.cursor ? null : 'opaque-cursor',
        },
      }),
    );
    renderRoute();
    await screen.findByText('TNX-2026-1');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('TNX-2026-2')).toBeInTheDocument();
    expect(access.list).toHaveBeenLastCalledWith(
      { limit: 25, cursor: 'opaque-cursor' },
      expect.anything(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('TNX-2026-1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('link', { name: /View details/ }));
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('link', { name: '← Orders' }));
    expect(await screen.findByText('TNX-2026-2')).toBeInTheDocument();
  });
  it('retains only five cursor pages and restarts safely after navigating beyond them', async () => {
    access.list.mockImplementation((request: { cursor?: string }) => {
      const number = request.cursor ? Number(request.cursor.slice(7)) : 1;
      return Promise.resolve({
        schemaVersion: 1,
        result: {
          items: [
            { ...row, id: `ord_${number}`, orderNumber: `TNX-2026-${number}` },
          ],
          nextCursor: number < 7 ? `cursor_${number + 1}` : null,
        },
      });
    });
    renderRoute();
    for (let number = 1; number < 7; number += 1) {
      expect(await screen.findByText(`TNX-2026-${number}`)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(await screen.findByText('TNX-2026-7')).toBeInTheDocument();
    expect(screen.getByText(/Page 7\./)).toBeInTheDocument();
    for (let number = 6; number >= 3; number -= 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
      expect(await screen.findByText(`TNX-2026-${number}`)).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'First page' }));
    expect(await screen.findByText('TNX-2026-1')).toBeInTheDocument();
    expect(await screen.findByText(/Page 1\./)).toBeInTheDocument();
    expect(access.list).toHaveBeenLastCalledWith(
      { limit: 25 },
      expect.anything(),
    );
  });
  it('drops the old cursor when refreshing or changing filters', async () => {
    access.list.mockImplementation(
      (request: { cursor?: string; status?: string }) =>
        Promise.resolve({
          schemaVersion: 1,
          result: {
            items: [row],
            nextCursor: request.cursor ? null : 'opaque-cursor',
          },
        }),
    );
    renderRoute();
    await screen.findByText('TNX-2026-1');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(screen.getByText(/Page 2\./)).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() =>
      expect(screen.getByText(/Page 1\./)).toBeInTheDocument(),
    );
    expect(access.list).toHaveBeenLastCalledWith(
      { limit: 25 },
      expect.anything(),
    );
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'PACKED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(access.list).toHaveBeenLastCalledWith(
        { limit: 25, status: 'PACKED' },
        expect.anything(),
      ),
    );
    expect(await screen.findByText(/Page 1\./)).toBeInTheDocument();
  });
  it('keeps loading, empty and failure states distinct', async () => {
    access.list.mockResolvedValue({
      schemaVersion: 1,
      result: { items: [], nextCursor: null },
    });
    renderRoute();
    expect(await screen.findByText('No orders yet')).toBeInTheDocument();
    expect(screen.queryByText('Orders unavailable')).not.toBeInTheDocument();
  });
  it('shows initial loading and a service failure without presenting an empty result', async () => {
    let resolve!: (value: unknown) => void;
    access.list.mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const view = renderRoute();
    expect(screen.getByLabelText('Loading orders')).toBeInTheDocument();
    await act(async () => {
      resolve({ schemaVersion: 1, result: { items: [row], nextCursor: null } });
    });
    expect(await screen.findByText('TNX-2026-1')).toBeInTheDocument();
    view.unmount();
    access.list.mockRejectedValue(new OrderFailure('uncertain'));
    renderRoute();
    expect(await screen.findByText('Orders unavailable')).toBeInTheDocument();
    expect(
      screen.getByText('Could not load order data. Try again later.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/operation outcome is unconfirmed/)).toBeNull();
    expect(screen.queryByText('No orders yet')).not.toBeInTheDocument();
  });
  it('offers a first-page restart when a cursor is rejected', async () => {
    access.list.mockImplementation((request: { cursor?: string }) =>
      request.cursor
        ? Promise.reject(new OrderFailure('validation'))
        : Promise.resolve({
            schemaVersion: 1,
            result: { items: [row], nextCursor: 'opaque-cursor' },
          }),
    );
    renderRoute();
    await screen.findByText('TNX-2026-1');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('This page is no longer available'),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Restart from first page' }),
    );
    expect(await screen.findByText('TNX-2026-1')).toBeInTheDocument();
  });
  it('hides protected results when the orders permission is lost', async () => {
    const view = renderRoute();
    await screen.findByText('TNX-2026-1');
    act(() => {
      access.scopes = [];
      view.refresh();
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByText('TNX-2026-1')).not.toBeInTheDocument();
  });
});

describe('C7.3.3 order detail and timeline', () => {
  it('shows historical items, pricing and COD without inventing settlement or events', async () => {
    renderRoute('/orders/ord_1');
    expect(await screen.findByText('Historical Saree')).toBeInTheDocument();
    expect(
      screen.getByText('Cash on delivery · collection unverified'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        'No recorded lifecycle events yet. Placement is shown above as order information.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Mark packed/i }),
    ).not.toBeInTheDocument();
  });
  it('rejects invalid route IDs before a detail request', () => {
    renderRoute('/orders/bad%2Fid');
    expect(screen.getByText('Invalid order link')).toBeInTheDocument();
    expect(access.detail).not.toHaveBeenCalled();
  });
  it('keeps a valid detail visible when the timeline fails independently', async () => {
    access.events.mockRejectedValue(new OrderFailure('uncertain'));
    renderRoute('/orders/ord_1');
    expect(await screen.findByText('Historical Saree')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Timeline unavailable. Could not load order data. Try again later.',
      ),
    ).toBeInTheDocument();
  });
  it('renders nullable v2 fields and a read-only reason without a packing control', async () => {
    access.detail.mockResolvedValue({
      ...detail,
      result: {
        ...detail.result,
        order: {
          ...detail.result.order,
          schemaVersion: 2,
          status: 'PACKED',
          totalMinor: null,
          itemCount: null,
          subtotalMinor: null,
          discountMinor: null,
          shippingMinor: null,
          taxMinor: null,
          couponDiscountMinor: null,
          promotionDiscountMinor: null,
          paymentMethod: null,
          shippingAddress: null,
          recipient: null,
          updatedAt: null,
        },
        items: [],
        allowedActions: [],
        readOnlyReason: 'ORDER_NOT_ELIGIBLE',
      },
    });
    renderRoute('/orders/ord_1');
    expect(
      await screen.findByText(/management actions are unavailable/),
    ).toBeInTheDocument();
    expect(screen.getByText('Packed')).toBeInTheDocument();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(4);
    expect(
      screen.queryByRole('button', { name: /Mark packed/i }),
    ).not.toBeInTheDocument();
  });
  it('shows only trusted PACKED events and deduplicates overlapping pages', async () => {
    const event = {
      eventId: 'evt_1',
      orderId: 'ord_1',
      sequence: 1,
      type: 'PACKED',
      summaryCode: 'ORDER_PACKED',
      occurredAt: '2026-12-20T12:00:00.000Z',
    };
    access.events.mockImplementation((request: { cursor?: string }) =>
      Promise.resolve({
        schemaVersion: 1,
        result: {
          events: request.cursor
            ? [event, { ...event, eventId: 'evt_2', sequence: 2 }]
            : [event],
          nextCursor: request.cursor ? null : 'opaque-event-cursor',
        },
      }),
    );
    renderRoute('/orders/ord_1');
    expect(await screen.findByText(/Order packed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more events' }));
    await waitFor(() =>
      expect(screen.getAllByText(/Order packed/)).toHaveLength(2),
    );
    expect(access.events).toHaveBeenLastCalledWith(
      { orderId: 'ord_1', limit: 25, cursor: 'opaque-event-cursor' },
      expect.anything(),
    );
    expect(screen.queryByText('Dispatched')).not.toBeInTheDocument();
  });
  it('distinguishes not-found from an invalid response', async () => {
    access.detail.mockRejectedValue(new OrderFailure('not-found'));
    const view = renderRoute('/orders/ord_1');
    expect(await screen.findByText('Order not found')).toBeInTheDocument();
    view.unmount();
    access.detail.mockRejectedValue(new OrderFailure('invalid-response'));
    renderRoute('/orders/ord_1');
    expect(
      await screen.findByText('Order detail unavailable'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'The service returned order data that did not match the approved contract.',
      ),
    ).toBeInTheDocument();
  });
  it('hides detail PII after permission loss even if an older response resolves', async () => {
    let resolve!: (value: unknown) => void;
    access.detail.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const view = renderRoute('/orders/ord_1');
    await waitFor(() => expect(access.detail).toHaveBeenCalledTimes(1));
    act(() => {
      access.status = 'denied';
      view.refresh();
    });
    await act(async () => {
      resolve(detail);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByText('Test customer')).not.toBeInTheDocument();
  });
  it('hides the previous account detail while the new account request is pending', async () => {
    const view = renderRoute('/orders/ord_1');
    expect(await screen.findByText('Test customer')).toBeInTheDocument();
    access.detail.mockImplementation(() => new Promise(() => undefined));
    act(() => {
      access.uid = 'admin-b';
      view.refresh();
    });
    expect(screen.queryByText('Test customer')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Loading order detail')).toBeInTheDocument();
  });
  it('does not expose a late timeline response after orders access is revoked', async () => {
    let resolve!: (value: unknown) => void;
    access.events.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const view = renderRoute('/orders/ord_1');
    await waitFor(() => expect(access.events).toHaveBeenCalledTimes(1));
    act(() => {
      access.scopes = [];
      view.refresh();
    });
    await act(async () => {
      resolve({
        schemaVersion: 1,
        result: {
          events: [
            {
              eventId: 'evt_1',
              orderId: 'ord_1',
              sequence: 1,
              type: 'PACKED',
              summaryCode: 'ORDER_PACKED',
              occurredAt: '2026-12-20T12:00:00.000Z',
            },
          ],
          nextCursor: null,
        },
      });
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByText(/Order packed/)).not.toBeInTheDocument();
  });
  it('renders the supported 50 historical items with long text without an unsupported action', async () => {
    const longName = 'Historical product '.repeat(12);
    access.detail.mockResolvedValue({
      ...detail,
      result: {
        ...detail.result,
        items: Array.from({ length: 50 }, (_, index) => ({
          ...detail.result.items[0],
          id: `item_${index}`,
          name: longName,
        })),
      },
    });
    renderRoute('/orders/ord_1');
    await screen.findByText('Test customer');
    expect(screen.getAllByRole('listitem')).toHaveLength(50);
    expect(
      screen.queryByRole('button', { name: /Mark packed/i }),
    ).not.toBeInTheDocument();
  });
});

describe('C7.3.4 trusted packing and recovery', () => {
  function eligibleDetail() {
    return {
      ...detail,
      result: {
        ...detail.result,
        allowedActions: ['MARK_PACKED'],
        readOnlyReason: null,
      },
    };
  }
  function packedDetail() {
    return {
      ...detail,
      result: {
        ...detail.result,
        order: { ...detail.result.order, status: 'PACKED', revision: 1 },
        allowedActions: [],
        readOnlyReason: 'ORDER_NOT_ELIGIBLE',
      },
    };
  }
  it('requires trusted eligibility and never offers packing for a read-only or packed order', async () => {
    access.detail.mockResolvedValue({
      ...detail,
      result: {
        ...detail.result,
        allowedActions: [],
        readOnlyReason: 'ORDER_NOT_ELIGIBLE',
      },
    });
    const view = renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    expect(
      screen.queryByRole('button', { name: 'Mark as packed' }),
    ).not.toBeInTheDocument();
    view.unmount();
    access.detail.mockResolvedValue(packedDetail());
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    expect(
      screen.queryByRole('button', { name: 'Mark as packed' }),
    ).not.toBeInTheDocument();
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('offers only the trusted shipment action and cancels without mutation', async () => {
    access.detail.mockResolvedValue({
      ...packedDetail(),
      result: {
        ...packedDetail().result,
        allowedActions: ['MARK_SHIPPED'],
        readOnlyReason: null,
      },
    });
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    expect(
      screen.queryByRole('button', { name: 'Mark as packed' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mark as shipped' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Packed → Shipped');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('cancels confirmation without mutation and submits one exact request without an optimistic status', async () => {
    let finish!: (value: unknown) => void;
    let journalExistedAtCall = false;
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockImplementation(
      (request: { operationId: string }) =>
        new Promise((resolve) => {
          journalExistedAtCall =
            window.localStorage.getItem(journalKey(request.operationId)) !==
            null;
          finish = resolve;
        }),
    );
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Confirmed → Packed');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(access.transition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await waitFor(() => expect(access.transition).toHaveBeenCalledTimes(1));
    const request = access.transition.mock.calls[0][0];
    expect(request).toMatchObject({
      orderId: 'ord_1',
      action: 'MARK_PACKED',
      expectedRevision: 0,
    });
    expect(request.operationId).toMatch(/^[a-f0-9-]{36}$/);
    expect(journalExistedAtCall).toBe(true);
    expect(screen.getByText('Packing in progress')).toBeInTheDocument();
    expect(
      screen.getByText('Confirmed', { selector: '.status' }),
    ).toBeInTheDocument();
    await act(async () => {
      finish({
        schemaVersion: 1,
        result: {
          orderId: 'ord_1',
          revision: 1,
          status: 'PACKED',
          eventId: `evt_${'a'.repeat(32)}`,
        },
      });
    });
    expect(access.transition).toHaveBeenCalledTimes(1);
  });
  it('keeps an uncertain attempt across navigation and reuses its exact identity for retry', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockRejectedValueOnce(new OrderFailure('uncertain'));
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    expect(
      await screen.findByText('Packing outcome unconfirmed'),
    ).toBeInTheDocument();
    const original = access.transition.mock.calls[0][0];
    fireEvent.click(screen.getByRole('link', { name: '← Orders' }));
    await screen.findByText('TNX-2026-1');
    expect(
      screen.getByText('Packing outcome needs review'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /View details/ }));
    await screen.findByText('Packing outcome unconfirmed');
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry exact request' }),
    );
    await waitFor(() => expect(access.transition).toHaveBeenCalledTimes(2));
    expect(access.transition.mock.calls[1][0]).toEqual(original);
    expect(
      screen.queryByRole('button', { name: 'Mark as packed' }),
    ).not.toBeInTheDocument();
  });
  it('does not trust a successful mutation response for another order', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockResolvedValue({
      schemaVersion: 1,
      result: {
        orderId: 'ord_other',
        revision: 1,
        status: 'PACKED',
        eventId: `evt_${'a'.repeat(32)}`,
      },
    });
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    expect(
      await screen.findByText('Packing outcome unconfirmed'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Confirmed', { selector: '.status' }),
    ).toBeInTheDocument();
    expect(access.detail).toHaveBeenCalledTimes(1);
  });
  it('keeps UNCONFIRMED and mismatched COMMITTED recovery unresolved', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockRejectedValueOnce(new OrderFailure('uncertain'));
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing outcome unconfirmed');
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    await waitFor(() => expect(access.reconcile).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/still unconfirmed/)).toBeInTheDocument();
    access.reconcile.mockResolvedValue({
      schemaVersion: 1,
      result: {
        state: 'COMMITTED',
        result: {
          orderId: 'ord_other',
          revision: 1,
          status: 'PACKED',
          eventId: `evt_${'a'.repeat(32)}`,
        },
      },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    expect(
      await screen.findByText(/Trusted operation status is unavailable/),
    ).toBeInTheDocument();
    expect(screen.queryByText('Packing confirmed')).not.toBeInTheDocument();
    expect(access.transition).toHaveBeenCalledTimes(1);
  });
  it('accepts matching COMMITTED reconciliation and refreshes authoritative detail', async () => {
    access.detail
      .mockResolvedValueOnce(eligibleDetail())
      .mockResolvedValue(packedDetail());
    access.transition.mockRejectedValueOnce(new OrderFailure('uncertain'));
    access.reconcile.mockImplementation(() =>
      Promise.resolve({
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
      }),
    );
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing outcome unconfirmed');
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    expect(await screen.findByText('Packing confirmed')).toBeInTheDocument();
    expect(access.reconcile.mock.calls[0][0]).toBe(
      access.transition.mock.calls[0][0].operationId,
    );
    expect(access.transition).toHaveBeenCalledTimes(1);
    expect(access.detail).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByRole('button', { name: 'Mark as packed' }),
    ).not.toBeInTheDocument();
  });
  it('preserves committed evidence when authoritative detail refresh fails', async () => {
    access.detail
      .mockResolvedValueOnce(eligibleDetail())
      .mockRejectedValue(new OrderFailure('offline'));
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    expect(await screen.findByText('Packing confirmed')).toBeInTheDocument();
    expect(
      await screen.findByText(/latest order detail could not be loaded/),
    ).toBeInTheDocument();
    expect(access.transition).toHaveBeenCalledTimes(1);
  });
  it('requires the original grant for retry after a same-actor grant change', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockRejectedValueOnce(new OrderFailure('uncertain'));
    const view = renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing outcome unconfirmed');
    act(() => {
      access.grantVersion = 2;
      view.refresh();
    });
    expect(
      screen.queryByRole('button', { name: 'Retry exact request' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Check operation status' }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    await waitFor(() => expect(access.reconcile).toHaveBeenCalledTimes(1));
    expect(access.reconcile.mock.calls[0][0]).toBe(
      access.transition.mock.calls[0][0].operationId,
    );
    expect(access.transition).toHaveBeenCalledTimes(1);
  });
  it('treats a trusted revision conflict as rejected and requires a fresh detail review', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockRejectedValue(new OrderFailure('conflict'));
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    expect(
      await screen.findByText('Packing not completed'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry exact request' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Refresh latest order' }),
    ).toBeInTheDocument();
  });
  it('blocks confirmation when the trusted order changes while the dialog is open', async () => {
    access.detail.mockResolvedValueOnce(eligibleDetail()).mockResolvedValue({
      ...eligibleDetail(),
      result: {
        ...eligibleDetail().result,
        order: { ...detail.result.order, revision: 1 },
      },
    });
    const view = renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    act(() => {
      access.grantVersion = 2;
      view.refresh();
    });
    expect(
      await screen.findByText(/changed while this confirmation was open/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirm packing' }),
    ).toBeDisabled();
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('discards late mutation results after an account switch', async () => {
    let finish!: (value: unknown) => void;
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing in progress');
    act(() => {
      access.uid = 'admin-b';
      view.refresh();
    });
    await act(async () => {
      finish({
        schemaVersion: 1,
        result: {
          orderId: 'ord_1',
          revision: 1,
          status: 'PACKED',
          eventId: `evt_${'a'.repeat(32)}`,
        },
      });
    });
    expect(screen.queryByText('Packing confirmed')).not.toBeInTheDocument();
  });
  it('never renders another actor operation notice under the current authorized session', async () => {
    access.uid = 'admin-b';
    const foreignOperation = {
      actorUid: 'admin-a',
      grantVersion: 1,
      scopes: 'orders',
      attempt: beginOrderAttempt({
        orderId: 'ord_1',
        action: 'MARK_PACKED' as const,
        expectedRevision: 0,
        operationId: 'operation_prior_actor',
      }),
      restored: false,
      refreshed: false,
      phase: 'unconfirmed' as const,
      message: 'Prior actor operation',
    };
    render(
      <MemoryRouter initialEntries={['/orders/ord_1']}>
        <DashboardQueryProvider>
          <OrderOperationContext.Provider
            value={{
              entries: { ord_1: foreignOperation },
              journalIssue: false,
              start: async () => {},
              reconcile: async () => {},
              retry: async () => {},
              dismiss: () => {},
            }}
          >
            <Routes>
              <Route path="/orders/:orderId" element={<OrderDetailPage />} />
            </Routes>
          </OrderOperationContext.Provider>
        </DashboardQueryProvider>
      </MemoryRouter>,
    );
    await screen.findByText('Historical Saree');
    expect(screen.queryByText('Prior actor operation')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Check operation status' }),
    ).not.toBeInTheDocument();
    expect(access.reconcile).not.toHaveBeenCalled();
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('keeps per-order unresolved identities and refuses a twenty-first entry', async () => {
    function Probe() {
      const operation = useOrderOperations();
      return (
        <div>
          <output>{Object.keys(operation.entries).length}</output>
          {Array.from({ length: 21 }, (_, index) => (
            <button
              key={index}
              onClick={() => void operation.start(`ord_${index}`, 0)}
            >
              Start {index}
            </button>
          ))}
        </div>
      );
    }
    access.transition.mockRejectedValue(new OrderFailure('uncertain'));
    render(
      <DashboardQueryProvider>
        <OrderOperationProvider>
          <Probe />
        </OrderOperationProvider>
      </DashboardQueryProvider>,
    );
    for (let index = 0; index < 21; index += 1)
      fireEvent.click(screen.getByRole('button', { name: `Start ${index}` }));
    expect(
      await screen.findByText('20', { selector: 'output' }),
    ).toBeInTheDocument();
    expect(access.transition).toHaveBeenCalledTimes(20);
    expect(
      new Set(access.transition.mock.calls.map((call) => call[0].operationId))
        .size,
    ).toBe(20);
  });
  it('restores an uncertain attempt after remount for reconciliation only', async () => {
    access.detail
      .mockResolvedValueOnce({
        ...detail,
        result: {
          ...detail.result,
          allowedActions: ['MARK_PACKED'],
          readOnlyReason: null,
        },
      })
      .mockResolvedValue(packedDetail());
    access.transition.mockRejectedValueOnce(new OrderFailure('uncertain'));
    const view = renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing outcome unconfirmed');
    const operationId = access.transition.mock.calls[0][0].operationId;
    expect(window.localStorage.getItem(journalKey(operationId))).not.toBeNull();
    view.unmount();
    renderRoute('/orders/ord_1');
    expect(
      await screen.findByText('Packing outcome unconfirmed'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry exact request' }),
    ).not.toBeInTheDocument();
    expect(access.transition).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    expect(
      await screen.findByText(/this restored attempt cannot be retried/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry exact request' }),
    ).not.toBeInTheDocument();
    access.reconcile.mockResolvedValue({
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
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Check operation status' }),
    );
    expect(await screen.findByText('Packing confirmed')).toBeInTheDocument();
    expect(access.reconcile.mock.calls[0][0]).toBe(operationId);
    await waitFor(() =>
      expect(window.localStorage.getItem(journalKey(operationId))).toBeNull(),
    );
  });
  it('hides a prior actor journal after account switching and never mutates from restoration', async () => {
    const prior = journalForAttempt('admin-a', 1, {
      orderId: 'ord_1',
      action: 'MARK_PACKED',
      expectedRevision: 0,
      operationId: 'operation_prior_admin',
    });
    expect(createOrderJournal(window.localStorage, prior)).toBe(true);
    access.uid = 'admin-b';
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    expect(
      screen.queryByText('Packing outcome unconfirmed'),
    ).not.toBeInTheDocument();
    expect(access.reconcile).not.toHaveBeenCalled();
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('blocks submission when durable journal persistence fails', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    const write = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota');
      });
    try {
      renderRoute('/orders/ord_1');
      await screen.findByText('Historical Saree');
      fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
      fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
      expect(
        await screen.findByText('Order recovery storage unavailable'),
      ).toBeInTheDocument();
      expect(access.transition).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });
  it('discovers a same-actor cross-tab journal without automatically mutating', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    const otherTab = journalForAttempt('admin-a', 1, {
      orderId: 'ord_1',
      action: 'MARK_PACKED',
      expectedRevision: 0,
      operationId: 'operation_other_tab',
    });
    expect(createOrderJournal(window.localStorage, otherTab)).toBe(true);
    fireEvent(
      window,
      new StorageEvent('storage', { key: journalKey(otherTab.operationId) }),
    );
    expect(
      await screen.findByText('Packing outcome unconfirmed'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry exact request' }),
    ).not.toBeInTheDocument();
    expect(access.transition).not.toHaveBeenCalled();
  });
  it('keeps the original uncertain attempt when its exact retry receives a conflict', async () => {
    access.detail.mockResolvedValue(eligibleDetail());
    access.transition
      .mockRejectedValueOnce(new OrderFailure('uncertain'))
      .mockRejectedValueOnce(new OrderFailure('conflict'));
    renderRoute('/orders/ord_1');
    await screen.findByText('Historical Saree');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as packed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm packing' }));
    await screen.findByText('Packing outcome unconfirmed');
    const first = access.transition.mock.calls[0][0];
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry exact request' }),
    );
    await waitFor(() => expect(access.transition).toHaveBeenCalledTimes(2));
    expect(access.transition.mock.calls[1][0]).toEqual(first);
    expect(
      await screen.findByText(/earlier outcome remains unconfirmed/),
    ).toBeInTheDocument();
    expect(
      window.localStorage.getItem(journalKey(first.operationId)),
    ).not.toBeNull();
  });
  it('releases terminal capacity only after an authoritative packed detail refresh', async () => {
    access.detail.mockResolvedValue(packedDetail());
    access.transition.mockImplementation(
      async (request: { orderId: string }) => ({
        schemaVersion: 1,
        result: {
          orderId: request.orderId,
          revision: 1,
          status: 'PACKED',
          eventId: `evt_${'a'.repeat(32)}`,
        },
      }),
    );
    function Probe() {
      const operations = useOrderOperations();
      return (
        <>
          <button
            onClick={() =>
              void (async () => {
                for (let index = 0; index < 21; index += 1)
                  await operations.start(`ord_${index}`, 0);
              })()
            }
          >
            Run accepted operations
          </button>
          <output>{Object.keys(operations.entries).length}</output>
        </>
      );
    }
    render(
      <DashboardQueryProvider>
        <OrderOperationProvider>
          <Probe />
        </OrderOperationProvider>
      </DashboardQueryProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Run accepted operations' }),
    );
    await waitFor(() => expect(access.transition).toHaveBeenCalledTimes(21));
    expect(window.localStorage.length).toBe(0);
    expect(
      Number(screen.getByText(/\d+/, { selector: 'output' }).textContent),
    ).toBeLessThanOrEqual(20);
  });
});
