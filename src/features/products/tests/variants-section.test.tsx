import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { CatalogViewProvider } from '@/features/catalog-view';
import {
  CatalogFailure,
  type ProductDetail,
  type VariantDetail,
} from '@/lib/catalog/catalog';
import { VariantsSection } from '../variants/components/VariantsSection';
import { useVariant, useVariants } from '../variants/hooks/useVariants';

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
vi.mock('../variants/hooks/useVariants', () => ({
  useVariants: vi.fn(),
  useVariant: vi.fn(),
}));
const session = {
  schemaVersion: 1,
  uid: 'admin',
  role: 'admin',
  grantVersion: 1,
  scopes: ['catalog'],
  verifiedAt: 1,
};
const item: VariantDetail = {
  id: 'var_abc',
  productId: 'prd_abc',
  sku: 'RED_M',
  name: 'Red Medium',
  attributes: { Color: 'Red' },
  priceMinor: 12999,
  mrpMinor: 15999,
  active: false,
  sortOrder: 1,
  revision: 2,
  image: {
    storagePath: 'catalog/products/red.png',
    url: 'https://example.test/red.png',
    altText: 'Red lamp',
  },
};
const product: ProductDetail = {
  id: 'prd_abc',
  legacyId: 1,
  name: 'Lamp',
  status: 'DRAFT',
  categoryId: null,
  brandId: null,
  minPriceMinor: null,
  thumbnail: null,
  updatedAt: null,
  revision: 1,
  slug: 'lamp',
  shortDescription: '',
  description: '',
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
const activeMutation = vi.fn();
const changed = vi.fn(async () => undefined);
function show(record = product) {
  return render(
    <CatalogViewProvider>
      <VariantsSection product={record} onChanged={changed} />
    </CatalogViewProvider>,
  );
}
function result(items: VariantDetail[]) {
  return {
    session,
    query: {
      data: { result: { items, nextCursor: 'next' } },
      isFetching: false,
      isError: false,
    },
    refresh: vi.fn(),
    save: { isPending: false, mutateAsync: vi.fn() },
    activeMutation: { isPending: false, mutateAsync: activeMutation },
  } as never;
}

describe('product-scoped variant section', () => {
  beforeEach(() => {
    vi.mocked(useVariants).mockReset();
    vi.mocked(useVariant).mockReset();
    activeMutation.mockReset();
    changed.mockReset();
    activeMutation.mockResolvedValue({
      schemaVersion: 1,
      result: { variant: item, productRevision: 2 },
    });
    vi.mocked(useVariants).mockReturnValue(result([item]));
    vi.mocked(useVariant).mockReturnValue({
      data: { result: { variant: item } },
      isFetching: false,
      isError: false,
    } as never);
  });

  it('lists bounded summaries, changes active filter, and advances with a cursor', () => {
    show();
    expect(screen.getByText('Red Medium')).toBeInTheDocument();
    expect(screen.getByText(/Image available in detail/)).toBeInTheDocument();
    expect(
      screen.queryByText(/onHand|inventory quantity/i),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'active' },
    });
    expect(useVariants).toHaveBeenCalledWith('prd_abc', 'active', '');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(useVariants).toHaveBeenCalledWith('prd_abc', 'active', 'next');
  });

  it('shows honest loading, empty and offline recovery states', () => {
    const loading = result([]) as ReturnType<typeof useVariants>;
    vi.mocked(useVariants).mockReturnValue({
      ...loading,
      query: { ...loading.query, data: undefined, isFetching: true },
    } as never);
    const first = show();
    expect(screen.getByText('Loading variants…')).toBeInTheDocument();
    first.unmount();

    vi.mocked(useVariants).mockReturnValue(result([]));
    const second = show();
    expect(
      screen.getByText('No variants match this status.'),
    ).toBeInTheDocument();
    second.unmount();

    const offline = result([]) as ReturnType<typeof useVariants>;
    vi.mocked(useVariants).mockReturnValue({
      ...offline,
      query: {
        ...offline.query,
        data: undefined,
        isError: true,
        error: new CatalogFailure('offline'),
      },
    } as never);
    show();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Catalog data unavailable',
    );
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });

  it('requires confirmation for activation and refreshes parent after validated success', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(activeMutation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm activation' }));
    await waitFor(() => expect(activeMutation).toHaveBeenCalledTimes(1));
    expect(activeMutation.mock.calls[0][0]).toMatchObject({
      productId: 'prd_abc',
      variantId: 'var_abc',
      expectedRevision: 2,
      active: true,
    });
    expect(changed).toHaveBeenCalledWith(2);
  });

  it('reports trusted last-active rejection without optimistic success', async () => {
    activeMutation.mockRejectedValue(new CatalogFailure('restricted'));
    vi.mocked(useVariants).mockReturnValue(result([{ ...item, active: true }]));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm deactivation' }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(/blocked by catalog dependencies/i),
      ).toBeInTheDocument(),
    );
    expect(changed).not.toHaveBeenCalled();
  });

  it('keeps archived variants read-only and previews approved detail media', async () => {
    show({ ...product, status: 'ARCHIVED' });
    expect(
      screen.queryByRole('button', { name: 'Add variant' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Activate' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View detail' }));
    expect(await screen.findByAltText('Red lamp')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Save variant' }),
    ).not.toBeInTheDocument();
  });
});
