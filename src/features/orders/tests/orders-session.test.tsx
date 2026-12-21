import { useEffect, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { useOrderList, useOrderSession } from '../hooks/useOrders';
import { orderKey } from '../utils/order-keys';

const access = vi.hoisted(() => ({
  uid: 'admin-a' as string | null,
  status: 'authorized' as 'authorized' | 'denied' | 'verifying',
  grantVersion: 1,
  scopes: ['orders'] as string[],
  list: vi.fn(),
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
        : { status: access.status, session: null },
    failClosed: vi.fn(),
  }),
}));
vi.mock('../services/orders.service', () => ({
  OrderFailure: class extends Error {
    kind = 'unavailable';
  },
  listOrders: (...args: unknown[]) => access.list(...args),
}));
let client: QueryClient;
function Probe({ children }: { children?: ReactNode }) {
  const current = useQueryClient();
  useEffect(() => {
    client = current;
  }, [current]);
  return children;
}
function wrapper({ children }: { children: ReactNode }) {
  return (
    <DashboardQueryProvider>
      <Probe>{children}</Probe>
    </DashboardQueryProvider>
  );
}
beforeEach(() => {
  access.uid = 'admin-a';
  access.status = 'authorized';
  access.grantVersion = 1;
  access.scopes = ['orders'];
  access.list.mockReset().mockResolvedValue({
    schemaVersion: 1,
    result: { items: [], nextCursor: null },
  });
});
describe('order read authorization and cache isolation', () => {
  it('uses principal, grant, scope, filters and page context without customer PII', () => {
    const session = {
      uid: 'admin-a',
      grantVersion: 1,
      scopes: ['orders'] as const,
    };
    const a = orderKey(session, 'demo', 'list', {
      status: 'CONFIRMED',
      limit: 25,
    });
    const b = orderKey({ ...session, grantVersion: 2 }, 'demo', 'list', {
      status: 'CONFIRMED',
      limit: 25,
    });
    expect(a).not.toEqual(b);
    expect(JSON.stringify(a)).not.toContain('customer');
  });
  it('disables reads without a matching authorized orders grant', async () => {
    access.scopes = ['catalog'];
    const view = renderHook(
      () => ({ session: useOrderSession(), data: useOrderList({}) }),
      { wrapper },
    );
    expect(view.result.current.session).toBeNull();
    expect(view.result.current.data.query.fetchStatus).toBe('idle');
    expect(access.list).not.toHaveBeenCalled();
  });
  it('does not retry a failed order read automatically', async () => {
    access.list.mockRejectedValue(new Error('Rejected order read'));
    const view = renderHook(() => useOrderList({}), { wrapper });
    await waitFor(() => expect(view.result.current.query.isError).toBe(true));
    expect(access.list).toHaveBeenCalledTimes(1);
  });
  it('clears cached orders on grant or account change and prevents late restoration', async () => {
    const resolves: Array<(value: unknown) => void> = [];
    access.list.mockImplementation(
      () =>
        new Promise((done) => {
          resolves.push(done);
        }),
    );
    const view = renderHook(() => useOrderList({ limit: 25 }), { wrapper });
    await waitFor(() => expect(access.list).toHaveBeenCalledTimes(1));
    const oldKey = orderKey(
      { uid: 'admin-a', grantVersion: 1, scopes: ['orders'] },
      'trennex-staging-ebbeb',
      'list',
      { limit: 25 },
    );
    act(() => {
      access.grantVersion = 2;
      view.rerender();
    });
    expect(client.getQueryData(oldKey)).toBeUndefined();
    await act(async () => {
      resolves[0]({
        schemaVersion: 1,
        result: { items: [], nextCursor: null },
      });
    });
    expect(client.getQueryData(oldKey)).toBeUndefined();
    await waitFor(() => expect(access.list).toHaveBeenCalledTimes(2));
    const grantKey = orderKey(
      { uid: 'admin-a', grantVersion: 2, scopes: ['orders'] },
      'trennex-staging-ebbeb',
      'list',
      { limit: 25 },
    );
    act(() => {
      access.uid = 'admin-b';
      view.rerender();
    });
    await act(async () => {
      resolves[1]({
        schemaVersion: 1,
        result: { items: [], nextCursor: null },
      });
    });
    expect(client.getQueryData(grantKey)).toBeUndefined();
    await waitFor(() => expect(access.list).toHaveBeenCalledTimes(3));
    const accountKey = orderKey(
      { uid: 'admin-b', grantVersion: 2, scopes: ['orders'] },
      'trennex-staging-ebbeb',
      'list',
      { limit: 25 },
    );
    act(() => {
      access.status = 'denied';
      view.rerender();
    });
    await act(async () => {
      resolves[2]({
        schemaVersion: 1,
        result: { items: [], nextCursor: null },
      });
    });
    expect(client.getQueryData(accountKey)).toBeUndefined();
    expect(view.result.current.session).toBeNull();
  });
});
