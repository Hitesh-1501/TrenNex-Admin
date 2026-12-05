import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { callCatalog, catalogOwner } from '@/lib/catalog/catalog';
import { CatalogViewProvider } from '../CatalogViewProvider';
import { useCatalogView } from '../CatalogViewContext';

vi.mock('@/lib/catalog/catalog', async (original) => ({
  ...(await original<typeof import('@/lib/catalog/catalog')>()),
  callCatalog: vi.fn(),
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ session: { user: { uid: 'admin' } } }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state: {
      status: 'authorized',
      session: { uid: 'admin', grantVersion: 1, scopes: ['catalog'] },
    },
  }),
}));

function Probe() {
  const { recordAttempt } = useCatalogView();
  return (
    <button
      onClick={() =>
        recordAttempt('productSave', {
          owner: catalogOwner({
            uid: 'admin',
            grantVersion: 1,
            scopes: ['catalog'],
          }),
          signature: 'private-payload',
          operationId: 'recovery-test-01',
          request: { patch: { name: 'Private name' } },
          record: null,
          status: 'pending',
        })
      }
    >
      Start change
    </button>
  );
}

describe('catalog reload reconciliation', () => {
  it('persists only scoped identifiers and clears a trusted committed outcome', async () => {
    const first = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start change' }));
    const stored = sessionStorage.getItem('trennex.catalog.recovery.v1');
    expect(stored).toContain('recovery-test-01');
    expect(stored).not.toContain('Private name');
    expect(stored).not.toContain('private-payload');
    first.unmount();

    vi.mocked(callCatalog).mockResolvedValue({
      schemaVersion: 1,
      result: {
        state: 'COMMITTED',
        targetType: 'product',
        action: 'SAVE',
        targetId: 'prd_abc',
      },
    } as never);
    render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(
      screen.getByText('Catalog operation requires reconciliation'),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted operation status' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Start change' }),
      ).toBeInTheDocument(),
    );
    expect(sessionStorage.getItem('trennex.catalog.recovery.v1')).toBe('[]');
    expect(callCatalog).toHaveBeenCalledWith(
      'reconcileAdminCatalogOperation',
      { operationId: 'recovery-test-01' },
      expect.anything(),
    );
  });

  it('retains an unconfirmed operation and blocks fresh changes after reload', async () => {
    const first = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start change' }));
    first.unmount();
    vi.mocked(callCatalog).mockResolvedValue({
      schemaVersion: 1,
      result: { state: 'UNCONFIRMED' },
    } as never);
    render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted operation status' }),
    );
    await waitFor(() =>
      expect(screen.getByText(/may still be in flight/i)).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('button', { name: 'Start change' }),
    ).not.toBeInTheDocument();
  });
});
