import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSession } from '@/features/authorization';
import { CatalogFailure } from '@/lib/catalog/catalog';
import { MarketingOperationProvider } from '../context/MarketingOperationProvider';
import { MarketingRecoveryNotice } from '../components/MarketingRecoveryNotice';
import { useMarketingOperation } from '../context/marketing-operation-context';

const mutate = vi.fn();
const reconcile = vi.fn();
const failClosed = vi.fn();
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({ failClosed }),
}));
vi.mock('../services/marketing.service', () => ({
  mutateMarketing: (...args: unknown[]) => mutate(...args),
  reconcileMarketing: (...args: unknown[]) => reconcile(...args),
}));
const session: AdminSession = {
  schemaVersion: 1,
  uid: 'admin',
  role: 'admin',
  scopes: ['promotions'],
  grantVersion: 1,
  verifiedAt: 1,
};
const operationId = '961e3919-3661-400e-8c52-530b25223d2c';
const request = {
  operationId,
  expectedRevision: 0,
  label: 'Welcome',
  target: { type: 'PRODUCT' as const, ids: ['prd_1'] },
  discount: { type: 'PERCENT_BPS' as const, valueMinorOrBps: 1000 },
  minEligibleMinor: 0,
  maxDiscountMinor: null,
  globalLimit: 100,
  perUserLimit: 1,
  startAt: null,
  endAt: null,
};
function Harness() {
  const operation = useMarketingOperation();
  return (
    <>
      <button
        onClick={() =>
          void operation.execute('coupon', 'CREATE', request).catch(() => {})
        }
      >
        Create
      </button>
      <button
        onClick={() =>
          void operation
            .execute('coupon', 'CREATE', {
              ...request,
              operationId: '2c873ed6-ea3e-428f-805b-308c73e4f10b',
            })
            .catch(() => {})
        }
      >
        Create replacement
      </button>
      <button onClick={() => void operation.retry().catch(() => {})}>
        Retry
      </button>
      <button onClick={() => void operation.reconcile().catch(() => {})}>
        Reconcile
      </button>
      <span data-testid="recovery">
        {operation.recovery === null
          ? 'clear'
          : typeof operation.recovery === 'string'
            ? operation.recovery
            : operation.recovery.operationId}
      </span>
    </>
  );
}
function show(current = session) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <MarketingOperationProvider session={current}>
          <Harness />
          <MarketingRecoveryNotice />
        </MarketingOperationProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  sessionStorage.clear();
  mutate.mockReset();
  reconcile.mockReset();
  failClosed.mockReset();
});
describe('grant-scoped marketing operation recovery', () => {
  it('blocks a new coupon ID while a banner operation remains unresolved', () => {
    sessionStorage.setItem(
      'trennex.marketing.banner.recovery.v1',
      JSON.stringify({
        owner: 'admin:1:promotions',
        operationId,
        action: 'SAVE',
      }),
    );
    show();
    fireEvent.click(screen.getByText('Create'));
    expect(mutate).not.toHaveBeenCalled();
  });
  it('clears a marker only after confirmed coupon creation', async () => {
    mutate.mockResolvedValue({ coupon: { id: 'cpn_1' }, code: 'TN12345678' });
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
    expect(sessionStorage.getItem('trennex.marketing.operation.v1')).toBeNull();
    expect(mutate).toHaveBeenCalledTimes(1);
  });
  it('keeps uncertain evidence and blocks a replacement operation', async () => {
    mutate.mockRejectedValue(new CatalogFailure('uncertain'));
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    expect(
      sessionStorage.getItem('trennex.marketing.operation.v1'),
    ).not.toContain('code');
    fireEvent.click(screen.getByText('Create replacement'));
    expect(mutate).toHaveBeenCalledTimes(1);
  });
  it('reconciles only a matching coupon result and preserves UNCONFIRMED', async () => {
    mutate.mockRejectedValue(new CatalogFailure('uncertain'));
    reconcile
      .mockResolvedValueOnce({ result: { state: 'UNCONFIRMED', operationId } })
      .mockResolvedValueOnce({
        result: {
          state: 'COMMITTED',
          operationId,
          result: { coupon: { id: 'cpn_1' }, code: 'TN12345678' },
        },
      });
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(screen.getByText('Reconcile'));
    await waitFor(() => expect(reconcile).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('recovery')).toHaveTextContent(operationId);
    fireEvent.click(screen.getByText('Reconcile'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
  });
  it('keeps creation evidence if a committed coupon result lacks its recoverable code', async () => {
    mutate.mockRejectedValue(new CatalogFailure('uncertain'));
    reconcile.mockResolvedValue({
      result: {
        state: 'COMMITTED',
        operationId,
        result: { coupon: { id: 'cpn_1' } },
      },
    });
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(screen.getByText('Reconcile'));
    await waitFor(() => expect(reconcile).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('recovery')).toHaveTextContent(operationId);
  });
  it('resolves expired recovery without a code and links to the existing coupon', async () => {
    mutate.mockRejectedValue(new CatalogFailure('uncertain'));
    reconcile.mockResolvedValue({
      result: {
        state: 'RECOVERY_EXPIRED',
        operationId,
        result: {
          coupon: { id: 'cpn_1', label: 'Welcome', codeLast4: 'ABCD' },
        },
      },
    });
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
    expect(
      screen.getByRole('link', { name: 'Manage the existing coupon' }),
    ).toHaveAttribute('href', '/coupons/cpn_1');
    expect(screen.getByText(/Code ••••ABCD/)).toBeInTheDocument();
    expect(
      screen.getByText(/generated code is no longer recoverable/),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Generated coupon code'),
    ).not.toBeInTheDocument();
    expect(sessionStorage.getItem('trennex.marketing.operation.v1')).toBeNull();
    expect(mutate).toHaveBeenCalledTimes(1);
  });
  it('retains the marker when an expired result has another operation ID', async () => {
    mutate.mockRejectedValue(new CatalogFailure('uncertain'));
    reconcile.mockResolvedValue({
      result: {
        state: 'RECOVERY_EXPIRED',
        operationId: '2c873ed6-ea3e-428f-805b-308c73e4f10b',
        result: {
          coupon: { id: 'cpn_1', label: 'Welcome', codeLast4: 'ABCD' },
        },
      },
    });
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(/server returned an unexpected response/),
      ).toBeInTheDocument(),
    );
    expect(screen.getByTestId('recovery')).toHaveTextContent(operationId);
    expect(sessionStorage.getItem('trennex.marketing.operation.v1')).toContain(
      operationId,
    );
  });
  it('keeps the same operation after an expired replay error until trusted reconciliation', async () => {
    mutate
      .mockRejectedValueOnce(new CatalogFailure('uncertain'))
      .mockRejectedValueOnce(new CatalogFailure('recovery-expired'));
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry identical request' }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(/Coupon code recovery expired. Check trusted status/),
      ).toBeInTheDocument(),
    );
    expect(screen.getByTestId('recovery')).toHaveTextContent(operationId);
    expect(
      screen.queryByRole('button', { name: 'Retry identical request' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Create replacement'));
    expect(mutate).toHaveBeenCalledTimes(2);
  });
  it('fails closed on permission denial and isolates a different grant', async () => {
    mutate.mockRejectedValue(new CatalogFailure('denied'));
    show();
    fireEvent.click(screen.getByText('Create'));
    await waitFor(() => expect(failClosed).toHaveBeenCalledWith('denied'));
    expect(sessionStorage.getItem('trennex.marketing.operation.v1')).toBeNull();
    sessionStorage.setItem(
      'trennex.marketing.operation.v1',
      JSON.stringify({
        owner: 'admin:1:promotions',
        operationId,
        entity: 'coupon',
        action: 'CREATE',
      }),
    );
    const other = { ...session, grantVersion: 2 };
    show(other);
    expect(screen.getAllByTestId('recovery').at(-1)).toHaveTextContent(
      'foreign',
    );
  });
});
