import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { AdminSession } from '@/features/authorization';
import { CatalogFailure, type ProductDetail } from '@/lib/catalog/catalog';
import { CatalogViewProvider } from '@/features/catalog-view';
import { ProductForm } from '../components/ProductForm';
import type { SaveProduct } from '../services/products.service';
vi.mock('@/features/media', () => ({ ApprovedAssetPicker: () => null }));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ session: { user: { uid: 'admin' } } }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state: {
      status: 'authorized',
      session: { uid: 'admin', grantVersion: 1, scopes: ['catalog'] },
    },
    failClosed: vi.fn(),
  }),
}));
vi.mock('@/features/categories', () => ({
  listCategories: vi.fn(async () => ({
    schemaVersion: 1,
    result: { items: [] },
  })),
}));
vi.mock('@/features/brands', () => ({
  listBrands: vi.fn(async () => ({ schemaVersion: 1, result: { items: [] } })),
}));
vi.mock('../hooks/useApprovedMedia', () => ({
  useApprovedMedia: () => ({
    products: {
      data: { pages: [{ result: { items: [] } }] },
      isFetching: false,
      isError: false,
      hasNextPage: false,
    },
    variants: { isFetching: false, isError: false },
  }),
}));

const session: AdminSession = {
  schemaVersion: 1,
  uid: 'admin',
  role: 'admin',
  scopes: ['catalog'],
  grantVersion: 1,
  verifiedAt: 1,
};
const product: ProductDetail = {
  id: 'prd_abc',
  legacyId: 7,
  name: 'Copper Lamp',
  status: 'DRAFT',
  categoryId: null,
  brandId: null,
  minPriceMinor: null,
  thumbnail: null,
  updatedAt: null,
  revision: 2,
  slug: 'copper-lamp',
  shortDescription: '',
  description: 'Existing details',
  tags: [],
  specifications: {},
  shippingInformation: '',
  warrantyInformation: '',
  returnPolicy: '',
  images: [],
  featured: false,
  newArrival: false,
  sortOrder: 0,
  maxPriceMinor: null,
  minMrpMinor: null,
  discountPercent: 0,
  availability: 'OUT_OF_STOCK',
  publishedAt: null,
};
function show(
  record: ProductDetail | null,
  onSave: (request: {
    operationId: string;
    patch: object;
    productId?: string;
    expectedRevision?: number;
  }) => Promise<void>,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CatalogViewProvider>
        <ProductForm
          record={record}
          session={session}
          pending={false}
          onSave={onSave}
          onCancel={vi.fn()}
        />
      </CatalogViewProvider>
    </QueryClientProvider>,
  );
}

describe('product form', () => {
  it('creates a simple draft with one trusted default variant request', async () => {
    const save = vi.fn(async (request: SaveProduct) => {
      expect(request.operationId).toBeTruthy();
    });
    show(null, save);
    fireEvent.change(screen.getByLabelText('Product type'), {
      target: { value: 'SIMPLE' },
    });
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Simple Shirt' },
    });
    fireEvent.change(screen.getByLabelText('SKU'), {
      target: { value: 'shirt-01' },
    });
    fireEvent.change(screen.getByLabelText('Selling price (₹)'), {
      target: { value: '499.00' },
    });
    fireEvent.change(screen.getByLabelText('MRP (₹)'), {
      target: { value: '699.00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0].patch).toMatchObject({
      productType: 'SIMPLE',
      simpleVariant: { sku: 'SHIRT-01', priceMinor: 49900, mrpMinor: 69900 },
    });
  });

  it('prefills simple pricing and preserves it on unrelated metadata edits', async () => {
    const save = vi.fn(async (request: SaveProduct) => {
      expect(request.operationId).toBeTruthy();
    });
    show(
      {
        ...product,
        productType: 'SIMPLE',
        simpleVariant: {
          id: 'var_default',
          sku: 'SHIRT-01',
          priceMinor: 49900,
          mrpMinor: 69900,
        },
      },
      save,
    );
    expect(screen.getByLabelText('SKU')).toHaveValue('SHIRT-01');
    fireEvent.change(screen.getByLabelText('Detailed description'), {
      target: { value: 'Updated details' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0].patch).toEqual({
      description: 'Updated details',
    });
  });
  it('edits the simple SKU and prices through the product operation', async () => {
    const save = vi.fn(async (request: SaveProduct) => {
      expect(request.operationId).toBeTruthy();
    });
    show(
      {
        ...product,
        productType: 'SIMPLE',
        simpleVariant: {
          id: 'var_default',
          sku: 'SHIRT-01',
          priceMinor: 49900,
          mrpMinor: 69900,
        },
      },
      save,
    );
    fireEvent.change(screen.getByLabelText('SKU'), {
      target: { value: 'shirt-02' },
    });
    fireEvent.change(screen.getByLabelText('Selling price (₹)'), {
      target: { value: '425.50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      productId: product.id,
      expectedRevision: product.revision,
      patch: {
        simpleVariant: { sku: 'SHIRT-02', priceMinor: 42550, mrpMinor: 69900 },
      },
    });
    expect(Object.keys(save.mock.calls[0][0].patch)).toEqual(['simpleVariant']);
  });

  it('keeps variable creation on the manual variant path', async () => {
    const save = vi.fn(async (request: SaveProduct) => {
      expect(request.operationId).toBeTruthy();
    });
    show(null, save);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Variable Shirt' },
    });
    expect(screen.queryByLabelText('SKU')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0].patch).toMatchObject({
      productType: 'VARIABLE',
    });
    expect(save.mock.calls[0][0].patch.simpleVariant).toBeUndefined();
  });
  it('prefills existing descriptions and sends only an explicit clear with revision', async () => {
    const save = vi.fn(
      async (request: {
        operationId: string;
        patch: object;
        productId?: string;
        expectedRevision?: number;
      }) => {
        expect(request.operationId).toBeTruthy();
      },
    );
    show(product, save);
    expect(screen.getByLabelText('Detailed description')).toHaveValue(
      'Existing details',
    );
    fireEvent.change(screen.getByLabelText('Detailed description'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      productId: 'prd_abc',
      expectedRevision: 2,
      patch: { description: '' },
    });
    expect(Object.keys(save.mock.calls[0][0].patch)).toEqual(['description']);
  });

  it('creates a draft with one operation ID and retries uncertain outcome using the same request', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new CatalogFailure('uncertain'))
      .mockResolvedValueOnce(undefined);
    show(null, save);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'New Lamp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(
        screen.getByText(/result could not be confirmed/i),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0]).toEqual(save.mock.calls[0][0]);
    expect(save.mock.calls[0][0].operationId).toBeTruthy();
    expect(save.mock.calls[0][0].productId).toBeUndefined();
  });

  it('blocks a different request while an uncertain creation awaits reconciliation', async () => {
    const save = vi.fn().mockRejectedValueOnce(new CatalogFailure('uncertain'));
    show(null, save);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'New Lamp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(
        screen.getByText(/result could not be confirmed/i),
      ).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Different Lamp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(
        screen.getByText(/Retry the unconfirmed request/i),
      ).toBeInTheDocument(),
    );
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('does not submit a second create while the first response is pending', async () => {
    const save = vi.fn(() => new Promise<void>(() => {}));
    show(null, save);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Pending Lamp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Creating…' }));
    expect(save).toHaveBeenCalledTimes(1);
  });
});
