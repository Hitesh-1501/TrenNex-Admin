import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
const access = vi.hoisted(() => ({ authorized: true, grantVersion: 1 }));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state: access.authorized
      ? {
          status: 'authorized',
          session: {
            uid: 'admin',
            grantVersion: access.grantVersion,
            scopes: ['catalog'],
          },
        }
      : { status: 'verifying', session: null },
  }),
}));
afterEach(() => {
  access.authorized = true;
  access.grantVersion = 1;
});

function Probe() {
  const { recordAttempt, settleAttempt } = useCatalogView();
  return (
    <>
      <input aria-label="Unsaved product name" defaultValue="Private draft" />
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
      <button
        onClick={() => settleAttempt('productSave', 'recovery-test-01', null)}
      >
        Complete change
      </button>
    </>
  );
}

describe('catalog reload reconciliation', () => {
  it('keeps a live product form mounted and removes its marker after a successful response', () => {
    access.authorized = false;
    const view = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    access.authorized = true;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    const draft = screen.getByRole('textbox', { name: 'Unsaved product name' });
    fireEvent.click(screen.getByRole('button', { name: 'Start change' }));
    expect(draft).toBeInTheDocument();
    expect(draft).toHaveValue('Private draft');
    expect(
      screen.queryByText('Catalog operation requires reconciliation'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete change' }));
    expect(sessionStorage.getItem('trennex.catalog.recovery.v1')).toBe('[]');
    expect(
      screen.getByRole('button', { name: 'Start change' }),
    ).toBeInTheDocument();
  });

  it('persists only scoped identifiers and clears a trusted committed outcome', async () => {
    const onConfirmed = vi.fn();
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
      <CatalogViewProvider onConfirmed={onConfirmed}>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(
      screen.getByText('Catalog operation requires reconciliation'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Product save · Operation recovery-test-01/),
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
    expect(onConfirmed).toHaveBeenCalledOnce();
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
    expect(sessionStorage.getItem('trennex.catalog.recovery.v1')).toContain(
      'recovery-test-01',
    );
  });

  it('does not release a prior grant marker when its late status response arrives', async () => {
    sessionStorage.setItem(
      'trennex.catalog.recovery.v1',
      JSON.stringify([
        {
          owner: 'admin:1:catalog',
          slot: 'productSave',
          operationId: 'recovery-test-01',
          expiresAt: Date.now() + 60_000,
        },
      ]),
    );
    let complete!: (value: unknown) => void;
    vi.mocked(callCatalog).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }) as never,
    );
    const onConfirmed = vi.fn();
    const view = render(
      <CatalogViewProvider onConfirmed={onConfirmed}>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted operation status' }),
    );
    access.grantVersion = 2;
    view.rerender(
      <CatalogViewProvider onConfirmed={onConfirmed}>
        <Probe />
      </CatalogViewProvider>,
    );
    await act(async () => {
      complete({
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          targetType: 'product',
          action: 'SAVE',
          targetId: 'prd_abc',
        },
      });
    });
    expect(onConfirmed).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('trennex.catalog.recovery.v1')).toContain(
      'recovery-test-01',
    );
  });
});
