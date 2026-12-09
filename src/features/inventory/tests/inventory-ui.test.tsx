import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogFailure } from '@/lib/catalog/catalog';
import { InventoryPage } from '../pages/InventoryPage';
import { StockAdjustmentDialog } from '../components/StockAdjustmentDialog';
import type { InventoryRow } from '../schemas/inventory.schema';
import { rememberInventoryOperation } from '../utils/recovery';

const row: InventoryRow = {
  productId: 'prd_test',
  variantId: 'var_test',
  productName: 'Copper Lamp',
  productStatus: 'ACTIVE',
  sku: 'LAMP-001',
  variantName: 'Standard',
  active: true,
  onHand: 12,
  reserved: 2,
  available: 10,
  lowStockThreshold: 5,
  stockState: 'IN_STOCK',
  revision: 3,
  updatedAt: null,
};
const mocks = vi.hoisted(() => ({
  pages: [] as Array<{ result: { items: unknown[]; nextCursor?: string } }>,
  hasNextPage: false,
  fetchNextPage: vi.fn(),
  refetch: vi.fn(),
  detailRefetch: vi.fn(),
  mutateAsync: vi.fn(),
  reconcile: vi.fn(),
  filters: null as unknown,
  movements: [] as unknown[],
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({ failClosed: vi.fn() }),
}));
vi.mock('@/components/catalog/CatalogDialog', () => ({
  CatalogDialog: ({
    open,
    children,
  }: {
    open: boolean;
    children: React.ReactNode;
  }) => (open ? <div role="dialog">{children}</div> : null),
}));
vi.mock('../hooks/useInventory', () => ({
  useInventoryList: (filters: unknown) => {
    mocks.filters = filters;
    return {
      session: { uid: 'admin', grantVersion: 1, scopes: ['inventory'] },
      query: {
        data: { pages: mocks.pages },
        isPending: false,
        isError: false,
        isFetching: false,
        hasNextPage: mocks.hasNextPage,
        isFetchingNextPage: false,
        fetchNextPage: mocks.fetchNextPage,
        refetch: mocks.refetch,
      },
    };
  },
  useInventoryDetail: () => ({
    data: { result: { inventory: row } },
    isPending: false,
    isError: false,
    refetch: mocks.detailRefetch,
  }),
  useMovements: () => ({
    data: { pages: [{ result: { items: mocks.movements } }] },
    isPending: false,
    isError: false,
    hasNextPage: false,
  }),
  useStockAdjustment: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));
vi.mock('../services/inventory.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/inventory.service')>()),
  reconcileStockOperation: mocks.reconcile,
}));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.pages = [{ result: { items: [row] } }];
  mocks.hasNextPage = false;
  mocks.movements = [];
});
describe('inventory management UI', () => {
  it('shows identification and stock detail, filters active variants by default', () => {
    render(<InventoryPage />);
    expect(screen.getByRole('heading', { name: 'Inventory' })).toBeTruthy();
    expect(screen.getByText('LAMP-001')).toBeTruthy();
    expect(mocks.filters).toMatchObject({ active: true, limit: 25 });
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText(/Revision 3/)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Stock movements' }),
    ).toBeTruthy();
  });
  it('keeps a continuation available for an empty filtered page', () => {
    mocks.pages = [{ result: { items: [], nextCursor: 'cursor' } }];
    mocks.hasNextPage = true;
    render(<InventoryPage />);
    expect(screen.getByText('No matches in loaded pages yet')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Load next inventory page' }),
    );
    expect(mocks.fetchNextPage).toHaveBeenCalledOnce();
  });
  it('applies SKU and status filters without losing bounded pagination', async () => {
    render(<InventoryPage />);
    fireEvent.change(screen.getByLabelText('SKU prefix'), {
      target: { value: 'lamp' },
    });
    fireEvent.change(screen.getByLabelText('Variant status'), {
      target: { value: 'inactive' },
    });
    fireEvent.change(screen.getByLabelText('Stock state'), {
      target: { value: 'LOW_STOCK' },
    });
    await waitFor(() =>
      expect(mocks.filters).toMatchObject({
        skuPrefix: 'LAMP',
        active: false,
        stockState: 'LOW_STOCK',
        limit: 25,
      }),
    );
  });
  it('renders read-only checkout and administrator movements without customer fields', () => {
    mocks.movements = [
      {
        id: 'mov_1',
        productId: row.productId,
        variantId: row.variantId,
        kind: 'CHECKOUT',
        deltaOnHand: -2,
        beforeOnHand: 12,
        afterOnHand: 10,
        beforeAvailable: 10,
        afterAvailable: 8,
        beforeRevision: 3,
        afterRevision: 4,
        reasonCode: 'CHECKOUT',
        note: '',
        actorUid: null,
        checkoutOrderId: 'ord_123',
        createdAt: null,
      },
    ];
    render(<InventoryPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText('Order ord_123')).toBeTruthy();
    expect(screen.queryByText(/customerEmail/)).toBeNull();
  });
  it('previews and confirms an adjustment against the reviewed revision', async () => {
    const onAdjust = vi.fn(async () => undefined);
    render(
      <StockAdjustmentDialog
        open
        onOpenChange={vi.fn()}
        record={row}
        latest={row}
        busy={false}
        attempt={null}
        onAdjust={onAdjust}
        onRetry={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('Quantity to change'), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview adjustment' }));
    expect(await screen.findByText(/12 → 16/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm stock change' }),
    );
    expect(onAdjust).toHaveBeenCalledWith(
      expect.objectContaining({
        variantId: row.variantId,
        expectedRevision: 3,
        mode: 'DELTA',
        deltaOnHand: 4,
      }),
    );
  });
  it('preserves entered quantity and requires explicit review after a revision change', async () => {
    const onAdjust = vi.fn(async () => undefined);
    const view = render(
      <StockAdjustmentDialog
        open
        onOpenChange={vi.fn()}
        record={row}
        latest={row}
        busy={false}
        attempt={null}
        onAdjust={onAdjust}
        onRetry={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('Quantity to change'), {
      target: { value: '3' },
    });
    view.rerender(
      <StockAdjustmentDialog
        open
        onOpenChange={vi.fn()}
        record={row}
        latest={{ ...row, revision: 4, onHand: 13, available: 11 }}
        busy={false}
        attempt={null}
        onAdjust={onAdjust}
        onRetry={vi.fn()}
      />,
    );
    expect(
      screen
        .getByRole('button', { name: 'Preview adjustment' })
        .hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(
      screen.getByRole('button', { name: 'Review refreshed stock' }),
    );
    expect(
      (screen.getByLabelText('Quantity to change') as HTMLInputElement).value,
    ).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: 'Preview adjustment' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm stock change' }),
    );
    expect(onAdjust).toHaveBeenCalledWith(
      expect.objectContaining({ expectedRevision: 4 }),
    );
  });
  it('retains an uncertain operation and settles only after trusted confirmation', async () => {
    mocks.mutateAsync.mockRejectedValueOnce(new CatalogFailure('uncertain'));
    mocks.reconcile.mockResolvedValue({
      schemaVersion: 1,
      result: {
        state: 'COMMITTED',
        response: {
          inventory: { ...row, revision: 4, onHand: 13, available: 11 },
        },
      },
    });
    render(<InventoryPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adjust stock' }));
    fireEvent.change(screen.getByLabelText('Quantity to change'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview adjustment' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm stock change' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          name: 'Inventory operation requires reconciliation',
        }),
      ).toBeTruthy(),
    );
    expect(
      screen.getByRole('button', { name: 'Retry same action' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Confirm stock change' }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', {
          name: 'Inventory operation requires reconciliation',
        }),
      ).toBeNull(),
    );
    expect(mocks.mutateAsync).toHaveBeenCalledOnce();
  });
  it('does not start a second mutation while the original operation is in flight', async () => {
    let settle!: (value: unknown) => void;
    mocks.mutateAsync.mockImplementation(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    render(<InventoryPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adjust stock' }));
    fireEvent.change(screen.getByLabelText('Quantity to change'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview adjustment' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm stock change' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry same action' }));
    expect(mocks.mutateAsync).toHaveBeenCalledOnce();
    settle({
      schemaVersion: 1,
      result: { inventory: { ...row, revision: 4, onHand: 13, available: 11 } },
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', {
          name: 'Inventory operation requires reconciliation',
        }),
      ).toBeNull(),
    );
  });
  it('restores a scoped hold after reload and requires trusted reconciliation', () => {
    rememberInventoryOperation({
      owner: 'admin:1:inventory',
      variantId: row.variantId,
      operationId: 'operation-reloaded',
    });
    render(<InventoryPage />);
    expect(screen.getByText('Operation operation-reloaded')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(
      screen
        .getByRole('button', { name: 'Adjust stock' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
  it('refreshes the list without an invalid detail request after restored reconciliation', async () => {
    rememberInventoryOperation({
      owner: 'admin:1:inventory',
      variantId: row.variantId,
      operationId: 'operation-restored',
    });
    mocks.reconcile.mockResolvedValue({
      schemaVersion: 1,
      result: {
        state: 'COMMITTED',
        response: {
          inventory: { ...row, revision: 4, onHand: 13, available: 11 },
        },
      },
    });
    render(<InventoryPage />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(screen.queryByText('Operation operation-restored')).toBeNull(),
    );
    expect(mocks.refetch).toHaveBeenCalled();
    expect(mocks.detailRefetch).not.toHaveBeenCalled();
  });
});
