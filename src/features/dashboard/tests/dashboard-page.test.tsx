import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { useEffect } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { AdminSession } from '@/features/authorization';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { DashboardPage } from '../pages/DashboardPage';
import { DashboardFiltersProvider } from '../context/DashboardFiltersProvider';
import { fetchAdminDashboard } from '../services/dashboard.service';
import { DashboardFailure } from '../types/dashboard.types';
import { fullResponse, fullSession } from './fixtures';
import { dashboardDefaults, dashboardIdentity } from '../utils/dashboard';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { catalogKey } from '@/lib/catalog/catalog';
import type { DashboardResponse } from '../schemas/dashboard.schema';

const cacheObserver = vi.fn<(client: QueryClient) => void>();
function cacheClient(): QueryClient {
  const value = cacheObserver.mock.lastCall?.[0];
  if (!value) throw new Error('Query client was not observed.');
  return value;
}
function CacheProbe() {
  const client = useQueryClient();
  useEffect(() => {
    cacheObserver(client);
  }, [client]);
  return null;
}

const context = vi.hoisted(() => ({
  uid: 'admin-one' as string | null,
  session: null as AdminSession | null,
  revalidating: false,
  failClosed: vi.fn(),
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    session: { user: context.uid ? { uid: context.uid } : null },
  }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state: context.revalidating
      ? { status: 'verifying', session: null }
      : context.session
        ? { status: 'authorized', session: context.session }
        : { status: 'denied', session: null },
    failClosed: context.failClosed,
  }),
}));
vi.mock('../services/dashboard.service', () => ({
  fetchAdminDashboard: vi.fn(),
}));
vi.mock('recharts', () => {
  const Container = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  const Empty = () => null;
  return {
    ResponsiveContainer: Container,
    BarChart: Container,
    PieChart: Container,
    Pie: Container,
    Bar: Empty,
    Cell: Empty,
    CartesianGrid: Empty,
    XAxis: Empty,
    YAxis: Empty,
    Tooltip: Empty,
  };
});

beforeAll(async () => {
  // Resolve the production lazy chart module before timed UI assertions begin.
  await import('../components/charts/DashboardCharts');
});

function tree() {
  return (
    <DashboardFiltersProvider>
      <DashboardQueryProvider>
        <CacheProbe />
        {context.revalidating ? (
          <p>Verifying administrator access…</p>
        ) : (
          <DashboardPage />
        )}
      </DashboardQueryProvider>
    </DashboardFiltersProvider>
  );
}

function show() {
  return render(tree());
}

beforeEach(() => {
  cacheObserver.mockClear();
  context.uid = 'admin-one';
  context.session = fullSession;
  context.revalidating = false;
  context.failClosed.mockClear();
  vi.mocked(fetchAdminDashboard).mockReset();
  vi.mocked(fetchAdminDashboard).mockResolvedValue(fullResponse);
});

describe('trusted dashboard presentation and lifecycle', () => {
  it.each([
    'VERIFIED_COMPLETE',
    'VERIFIED_AS_OF',
    'PENDING_CONTRIBUTIONS',
    'INITIALIZING',
    'RECONCILIATION_REQUIRED',
    'INVALID',
    'METRICS_UNAVAILABLE',
  ] as const)(
    'renders v3 %s without inventing missing totals',
    async (state) => {
      context.session = { ...fullSession, scopes: ['orders'] };
      const verified =
        state === 'VERIFIED_COMPLETE' || state === 'VERIFIED_AS_OF';
      const empty = state === 'VERIFIED_COMPLETE';
      const unavailable = {
        available: false as const,
        reason: 'METRICS_UNAVAILABLE' as const,
      };
      const money = verified
        ? { available: true as const, minor: 0, currency: 'INR' as const }
        : unavailable;
      const response: DashboardResponse = {
        ...fullResponse,
        schemaVersion: 3,
        sections: {
          orders: {
            integrityState: state,
            generation: 'g1',
            verifiedAsOf: verified ? '2026-12-02T12:00:00.000Z' : null,
            coverageBoundary: empty ? '2026-12-02T12:00:00.000Z' : null,
            pendingContributions: state === 'VERIFIED_AS_OF' ? 1 : null,
            totalPlacedOrders: verified ? 0 : null,
            cancelledOrders: verified ? 0 : null,
            nonCancelledOrders: verified ? 0 : null,
            activity: verified ? fullResponse.sections.orders!.activity : null,
            placedOrderValue: money,
            cancelledPlacedValue: money,
            nonCancelledOrderValue: money,
            collectedPaymentValue: {
              available: false,
              reason: 'NO_SETTLEMENT_LEDGER',
            },
            recent: [],
          },
        },
      };
      vi.mocked(fetchAdminDashboard).mockResolvedValue(response);
      show();
      expect(
        await screen.findByRole('heading', { name: 'Placed orders' }),
      ).toBeInTheDocument();
      expect(screen.getByText('No settlement ledger')).toBeInTheDocument();
      if (verified) {
        expect(screen.getAllByText('₹0.00').length).toBeGreaterThan(0);
      } else {
        expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(3);
        expect(screen.queryByText('₹0.00')).not.toBeInTheDocument();
      }
    },
  );
  it('never requests before authorization and shows no-metrics for other scopes', () => {
    context.session = null;
    const view = show();
    expect(fetchAdminDashboard).not.toHaveBeenCalled();
    context.session = { ...fullSession, scopes: ['audit', 'media'] };
    view.rerender(tree());
    expect(
      screen.getByText('No dashboard metrics in your grant'),
    ).toBeInTheDocument();
    expect(fetchAdminDashboard).not.toHaveBeenCalled();
  });

  it('renders only authorized sections and distinguishes unavailable payment value', async () => {
    show();
    expect(await screen.findByText('Catalog overview')).toBeInTheDocument();
    expect(screen.getByText('Stock position')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Placed orders' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Banner status')).toBeInTheDocument();
    expect(screen.getByText('No settlement ledger')).toBeInTheDocument();
    expect(screen.getByText('Unclassified')).toBeInTheDocument();
    expect(screen.getAllByText('Historical pricing unverified')).toHaveLength(
      2,
    );
    expect(fetchAdminDashboard).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('heading', {
        name: 'Placed order activity (UTC)',
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Inventory health' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Catalog counts' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Banner activation status' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Operational insights' }),
    ).toBeInTheDocument();
    expect(fetchAdminDashboard).toHaveBeenCalledTimes(1);
  });

  it('renders catalog-only empty data without unauthorized controls', async () => {
    context.session = { ...fullSession, scopes: ['catalog'] };
    vi.mocked(fetchAdminDashboard).mockResolvedValue({
      ...fullResponse,
      sections: {
        catalog: { activeProducts: 0, categories: 0, brands: 0, variants: 0 },
      },
    });
    show();
    expect(await screen.findByText('Catalog overview')).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(4);
    expect(
      screen.queryByLabelText('Order activity range'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Low-stock threshold'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Placed orders')).not.toBeInTheDocument();
    expect(
      await screen.findByText('No catalog records in these categories.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Inventory health' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Banner activation status' }),
    ).not.toBeInTheDocument();
  });

  it.each(['inventory', 'orders'] as const)(
    'renders %s-only data',
    async (scope) => {
      context.session = { ...fullSession, scopes: [scope] };
      vi.mocked(fetchAdminDashboard).mockResolvedValue({
        ...fullResponse,
        sections: { [scope]: fullResponse.sections[scope] },
      });
      show();
      expect(
        await screen.findByRole('heading', {
          name: scope === 'inventory' ? 'Stock position' : 'Placed orders',
        }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
      expect(screen.queryByText('Banner status')).not.toBeInTheDocument();
    },
  );

  it('changes bounded filters and deduplicates a manual refresh in flight', async () => {
    show();
    await screen.findByText('Catalog overview');
    fireEvent.change(screen.getByLabelText('Order activity range'), {
      target: { value: '30' },
    });
    await waitFor(() =>
      expect(fetchAdminDashboard).toHaveBeenCalledWith(
        fullSession,
        { days: 30, lowStockThreshold: 5 },
        expect.any(AbortSignal),
      ),
    );
    fireEvent.change(screen.getByLabelText('Low-stock threshold'), {
      target: { value: '8' },
    });
    await waitFor(() =>
      expect(fetchAdminDashboard).toHaveBeenCalledWith(
        fullSession,
        { days: 30, lowStockThreshold: 8 },
        expect.any(AbortSignal),
      ),
    );
    const before = vi.mocked(fetchAdminDashboard).mock.calls.length;
    const pending = new Promise<typeof fullResponse>(() => undefined);
    vi.mocked(fetchAdminDashboard).mockReturnValueOnce(pending);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() =>
      expect(fetchAdminDashboard).toHaveBeenCalledTimes(before + 1),
    );
  });

  it('keeps filters and validated cache across routine revalidation without a new request', async () => {
    const view = show();
    await screen.findByText('Catalog overview');
    fireEvent.change(screen.getByLabelText('Order activity range'), {
      target: { value: '30' },
    });
    fireEvent.change(screen.getByLabelText('Low-stock threshold'), {
      target: { value: '8' },
    });
    await waitFor(() =>
      expect(fetchAdminDashboard).toHaveBeenCalledWith(
        fullSession,
        { days: 30, lowStockThreshold: 8 },
        expect.any(AbortSignal),
      ),
    );
    await waitFor(() =>
      expect(
        cacheClient().getQueryData(
          dashboardIdentity(fullSession, STAGING_PROJECT_ID, {
            days: 30,
            lowStockThreshold: 8,
          }),
        ),
      ).toBeDefined(),
    );
    const requests = vi.mocked(fetchAdminDashboard).mock.calls.length;
    context.revalidating = true;
    view.rerender(tree());
    expect(
      screen.getByText('Verifying administrator access…'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
    const later = Date.now() + 61_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
    context.revalidating = false;
    view.rerender(tree());
    expect(screen.getByLabelText('Order activity range')).toHaveValue('30');
    expect(screen.getByLabelText('Low-stock threshold')).toHaveValue('8');
    expect(screen.getByText('Catalog overview')).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: 'Loading dashboard' }),
    ).not.toBeInTheDocument();
    expect(fetchAdminDashboard).toHaveBeenCalledTimes(requests);
    clock.mockRestore();
  });

  it('shows service and offline errors without invented metrics', async () => {
    vi.mocked(fetchAdminDashboard).mockRejectedValue(
      new DashboardFailure('offline'),
    );
    const view = show();
    expect(await screen.findByText('You are offline')).toBeInTheDocument();
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
    view.unmount();
  });

  it('announces a transient refresh failure while retaining validated data', async () => {
    show();
    await screen.findByText('Catalog overview');
    vi.mocked(fetchAdminDashboard).mockRejectedValueOnce(
      new DashboardFailure('offline'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText(/Refresh failed/)).toBeInTheDocument();
    expect(screen.getByText('Catalog overview')).toBeInTheDocument();
  });

  it('fails closed on permission denial', async () => {
    vi.mocked(fetchAdminDashboard).mockRejectedValue(
      new DashboardFailure('denied'),
    );
    show();
    await waitFor(() =>
      expect(context.failClosed).toHaveBeenCalledWith('denied'),
    );
  });

  it('hides cached metrics immediately when a refresh is denied', async () => {
    show();
    await screen.findByText('Catalog overview');
    vi.mocked(fetchAdminDashboard).mockRejectedValueOnce(
      new DashboardFailure('denied'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() =>
      expect(context.failClosed).toHaveBeenCalledWith('denied'),
    );
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
    expect(
      screen.getByText('Administrator access unavailable'),
    ).toBeInTheDocument();
  });

  it('isolates cache after account, grant and scope changes', async () => {
    const view = show();
    await screen.findByText('Catalog overview');
    const oldKey = dashboardIdentity(
      fullSession,
      STAGING_PROJECT_ID,
      dashboardDefaults,
    );
    expect(cacheClient().getQueryData(oldKey)).toBeDefined();
    const catalogOldKey = catalogKey(
      fullSession,
      STAGING_PROJECT_ID,
      'categories',
      ['all', 'all', 'first'],
    );
    cacheClient().setQueryData(catalogOldKey, { items: [{ id: 'private' }] });
    context.uid = 'admin-two';
    context.session = {
      ...fullSession,
      uid: 'admin-two',
      grantVersion: 4,
      scopes: ['catalog'],
    };
    vi.mocked(fetchAdminDashboard).mockResolvedValue({
      ...fullResponse,
      sections: { catalog: fullResponse.sections.catalog },
    });
    view.rerender(tree());
    expect(cacheClient().getQueryData(oldKey)).toBeUndefined();
    expect(cacheClient().getQueryData(catalogOldKey)).toBeUndefined();
    await waitFor(() =>
      expect(fetchAdminDashboard).toHaveBeenCalledWith(
        context.session,
        expect.anything(),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.queryByText('Placed orders')).not.toBeInTheDocument();
    context.uid = null;
    context.session = null;
    view.rerender(tree());
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
    expect(
      cacheClient()
        .getQueryCache()
        .findAll({ queryKey: ['adminDashboard'] })
        .every((query) => query.state.data === undefined),
    ).toBe(true);
  });

  it('removes the old grant cache when scopes change for the same account', async () => {
    const view = show();
    await screen.findByText('Catalog overview');
    const oldKey = dashboardIdentity(
      fullSession,
      STAGING_PROJECT_ID,
      dashboardDefaults,
    );
    expect(cacheClient().getQueryData(oldKey)).toBeDefined();
    context.session = { ...fullSession, grantVersion: 4, scopes: ['orders'] };
    vi.mocked(fetchAdminDashboard).mockResolvedValue({
      ...fullResponse,
      sections: { orders: fullResponse.sections.orders },
    });
    view.rerender(tree());
    expect(cacheClient().getQueryData(oldKey)).toBeUndefined();
    expect(
      await screen.findByRole('heading', { name: 'Placed orders' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
  });

  it('does not display a late response after authorization loss', async () => {
    let release: ((value: typeof fullResponse) => void) | undefined;
    vi.mocked(fetchAdminDashboard).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const view = show();
    expect(
      screen.getByRole('status', { name: 'Loading dashboard' }),
    ).toBeInTheDocument();
    context.session = null;
    view.rerender(tree());
    release?.(fullResponse);
    await waitFor(() =>
      expect(
        screen.getByText('No dashboard metrics in your grant'),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText('Catalog overview')).not.toBeInTheDocument();
    expect(
      cacheClient()
        .getQueryCache()
        .findAll({ queryKey: ['adminDashboard'] })
        .every((query) => query.state.data === undefined),
    ).toBe(true);
  });
});
