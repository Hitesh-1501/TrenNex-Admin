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
import { OrdersPage } from '../pages/OrdersPage';
import { OrderDetailPage } from '../pages/OrderDetailPage';
import { OrderFailure } from '../services/orders.service';

const access = vi.hoisted(() => ({
  uid: 'admin-a' as string | null,
  status: 'authorized' as 'authorized' | 'denied',
  grantVersion: 1,
  scopes: ['orders'] as string[],
  list: vi.fn(),
  detail: vi.fn(),
  events: vi.fn(),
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
  listOrders: (...args: unknown[]) => access.list(...args),
  getOrder: (...args: unknown[]) => access.detail(...args),
  listOrderEvents: (...args: unknown[]) => access.events(...args),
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
      </DashboardQueryProvider>
    </MemoryRouter>
  );
}
function renderRoute(path = '/orders') {
  const view = render(routeTree(path));
  return { ...view, refresh: () => view.rerender(routeTree(path)) };
}

beforeEach(() => {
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
    expect(await screen.findByText(/Timeline unavailable/)).toBeInTheDocument();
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
