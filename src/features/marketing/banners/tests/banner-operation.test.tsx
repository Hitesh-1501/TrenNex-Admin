import { useEffect } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSession } from '@/features/authorization';
import { CatalogFailure } from '@/lib/catalog/catalog';
import { BannerOperationProvider } from '../context/BannerOperationProvider';
import { useBannerOperation } from '../hooks/useBannerOperation';
import { readRecovery } from '../utils/banner-recovery';
import { managed } from './fixtures';

const saveBanner = vi.fn();
const reconcileBannerOperation = vi.fn();
const failClosed = vi.fn();
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({ failClosed }),
}));
vi.mock('../services/banner.service', () => ({
  saveBanner: (request: unknown) => saveBanner(request),
  reconcileBannerOperation: (id: string) => reconcileBannerOperation(id),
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
  title: 'Banner',
  subtitle: '',
  altText: 'Copper',
  mediaAssetId: managed.mediaAssetId,
  placement: 'HOME_HERO' as const,
  destination: { type: 'DISPLAY_ONLY' as const },
  sortOrder: 0,
  startAt: null,
  endAt: null,
};
function Harness({ onResult }: { onResult?: (value: unknown) => void }) {
  const operation = useBannerOperation();
  useEffect(() => {
    onResult?.(operation);
  }, [operation, onResult]);
  return (
    <>
      <button
        onClick={() => void operation.execute('SAVE', request).catch(() => {})}
      >
        Save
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
function show(current = session, onResult?: (value: unknown) => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BannerOperationProvider session={current}>
        <Harness onResult={onResult} />
      </BannerOperationProvider>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  sessionStorage.clear();
  saveBanner.mockReset();
  reconcileBannerOperation.mockReset();
  failClosed.mockReset();
});

describe('trusted banner operation lifecycle', () => {
  it('blocks a new banner ID while another marketing operation remains unresolved', () => {
    sessionStorage.setItem(
      'trennex.marketing.operation.v1',
      JSON.stringify({
        owner: 'admin:1:promotions',
        operationId,
        entity: 'coupon',
        action: 'CREATE',
      }),
    );
    show();
    fireEvent.click(screen.getByText('Save'));
    expect(saveBanner).not.toHaveBeenCalled();
  });
  it('clears the marker only after confirmed success', async () => {
    saveBanner.mockResolvedValue({
      schemaVersion: 1,
      result: { banner: managed },
    });
    show();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
    expect(saveBanner).toHaveBeenCalledTimes(1);
    expect(readRecovery('admin:1:promotions')).toBeNull();
  });
  it('retains uncertain evidence and clears only after trusted reconciliation', async () => {
    saveBanner.mockRejectedValue(new CatalogFailure('uncertain'));
    reconcileBannerOperation.mockResolvedValue({
      schemaVersion: 1,
      result: { state: 'COMMITTED', operationId, result: { banner: managed } },
    });
    show();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent(operationId),
    );
    fireEvent.click(screen.getByText('Reconcile'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
    expect(readRecovery('admin:1:promotions')).toBeNull();
  });
  it('fails closed on denied mutation and clears definite failure evidence', async () => {
    saveBanner.mockRejectedValue(new CatalogFailure('denied'));
    show();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(failClosed).toHaveBeenCalledWith('denied'));
    expect(readRecovery('admin:1:promotions')).toBeNull();
  });
  it('prevents duplicate submission while an identical request is in flight', async () => {
    let resolve!: (value: unknown) => void;
    saveBanner.mockImplementation(
      () =>
        new Promise((yes) => {
          resolve = yes;
        }),
    );
    show();
    fireEvent.click(screen.getByText('Save'));
    fireEvent.click(screen.getByText('Save'));
    expect(saveBanner).toHaveBeenCalledTimes(1);
    resolve({ schemaVersion: 1, result: { banner: managed } });
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
  });
  it('requires a fresh review after a revision conflict', async () => {
    saveBanner.mockRejectedValue(new CatalogFailure('conflict'));
    show();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() =>
      expect(screen.getByTestId('recovery')).toHaveTextContent('clear'),
    );
    expect(readRecovery('admin:1:promotions')).toBeNull();
  });
  it('keeps operation evidence when the backend reports a reused ID', async () => {
    saveBanner.mockRejectedValue(new CatalogFailure('duplicate'));
    show();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(saveBanner).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(readRecovery('admin:1:promotions')).toMatchObject({
        operationId,
        collision: true,
      }),
    );
    fireEvent.click(screen.getByText('Reconcile'));
    expect(reconcileBannerOperation).not.toHaveBeenCalled();
  });
});
