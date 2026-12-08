import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { useInventorySession } from '../hooks/useInventory';

const access = vi.hoisted(() => ({
  uid: 'admin' as string | null,
  status: 'authorized' as 'authorized' | 'denied' | 'verifying',
  grantVersion: 1,
  scopes: ['inventory'] as string[],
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
beforeEach(() => {
  access.uid = 'admin';
  access.status = 'authorized';
  access.grantVersion = 1;
  access.scopes = ['inventory'];
});
let observedClient: QueryClient;
function Probe() {
  const client = useQueryClient();
  useEffect(() => {
    observedClient = client;
  }, [client]);
  const session = useInventorySession();
  const [, refresh] = useState(0);
  return (
    <>
      <span>
        {session ? `Allowed ${session.grantVersion}` : 'Inventory denied'}
      </span>
      <span>
        {client.getQueryData(['adminInventory', 'private'])
          ? 'Cached'
          : 'Empty cache'}
      </span>
      <button
        onClick={() => {
          client.setQueryData(['adminInventory', 'private'], { stock: 2 });
          refresh((value) => value + 1);
        }}
      >
        Cache stock
      </button>
    </>
  );
}
describe('inventory session and cache boundary', () => {
  it('keeps the same trusted session through background verification', () => {
    const result = renderHook(() => useInventorySession());
    expect(result.result.current?.grantVersion).toBe(1);
    result.rerender();
    expect(result.result.current?.uid).toBe('admin');
  });
  it('removes inventory access on permission loss or account change', () => {
    const result = renderHook(() => useInventorySession());
    access.scopes = ['catalog'];
    result.rerender();
    expect(result.result.current).toBeNull();
    access.scopes = ['inventory'];
    access.uid = 'other';
    result.rerender();
    expect(result.result.current?.uid).toBe('other');
    access.status = 'denied';
    result.rerender();
    expect(result.result.current).toBeNull();
  });
  it('clears protected inventory cache when the grant changes', () => {
    const view = render(
      <DashboardQueryProvider>
        <Probe />
      </DashboardQueryProvider>,
    );
    act(() => {
      screen.getByRole('button', { name: 'Cache stock' }).click();
    });
    expect(screen.getByText('Cached')).toBeTruthy();
    access.grantVersion = 2;
    view.rerender(
      <DashboardQueryProvider>
        <Probe />
      </DashboardQueryProvider>,
    );
    expect(
      observedClient.getQueryData(['adminInventory', 'private']),
    ).toBeUndefined();
  });
});
