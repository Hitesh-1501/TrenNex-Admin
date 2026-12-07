import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CatalogViewProvider } from '@/features/catalog-view';
import type { AdminSession } from '@/features/authorization';
import { CatalogFailure, type ProductDetail } from '@/lib/catalog/catalog';
import { VariantForm } from '../variants/components/VariantForm';
import { ProductLifecycle } from '../lifecycle/components/ProductLifecycle';
vi.mock('@/features/media', () => ({ ApprovedAssetPicker: () => null }));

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
vi.mock('../lifecycle/hooks/useProductReadiness', () => ({
  useProductReadiness: () => ({
    isFetching: false,
    isError: false,
    data: {
      result: { productId: 'prd_abc', revision: 2, ready: true, checks: [] },
    },
  }),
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
    failClosed: vi.fn(),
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
  legacyId: 1,
  name: 'Lamp',
  status: 'DRAFT',
  categoryId: 'cat',
  brandId: 'brand',
  minPriceMinor: null,
  thumbnail: {
    storagePath: 'catalog/products/lamp.png',
    url: 'https://example.test/lamp.png',
    altText: 'Lamp',
  },
  updatedAt: null,
  revision: 2,
  slug: 'lamp',
  shortDescription: 'Short',
  description: 'Full',
  tags: [],
  specifications: {},
  shippingInformation: 'Ships',
  warrantyInformation: '',
  returnPolicy: 'Returns',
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
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <CatalogViewProvider>{children}</CatalogViewProvider>
);

describe('variant form', () => {
  it('creates an inactive-by-contract variant with exact minor-unit prices and no inventory fields', async () => {
    const save = vi.fn(async (request: object) => {
      expect(request).toBeDefined();
    });
    render(
      <VariantForm
        productId="prd_abc"
        record={null}
        session={session}
        pending={false}
        onSave={save}
        onClose={vi.fn()}
      />,
      { wrapper },
    );
    fireEvent.change(screen.getByLabelText('SKU'), {
      target: { value: 'red_m' },
    });
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Red Medium' },
    });
    fireEvent.change(screen.getByLabelText('Selling price (INR)'), {
      target: { value: '129.99' },
    });
    fireEvent.change(screen.getByLabelText('MRP (INR)'), {
      target: { value: '159.99' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create variant' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      productId: 'prd_abc',
      patch: { sku: 'RED_M', priceMinor: 12999, mrpMinor: 15999, sortOrder: 0 },
    });
    expect(JSON.stringify(save.mock.calls[0][0])).not.toMatch(
      /inventory|onHand|active/,
    );
    expect(screen.getByText(/zero stock/i)).toBeInTheDocument();
  });

  it('reuses the exact operation ID after an uncertain save and blocks changed intent', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new CatalogFailure('uncertain'))
      .mockResolvedValueOnce(undefined);
    render(
      <VariantForm
        productId="prd_abc"
        record={null}
        session={session}
        pending={false}
        onSave={save}
        onClose={vi.fn()}
      />,
      { wrapper },
    );
    fireEvent.change(screen.getByLabelText('SKU'), {
      target: { value: 'red_m' },
    });
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Red Medium' },
    });
    fireEvent.change(screen.getByLabelText('Selling price (INR)'), {
      target: { value: '129.99' },
    });
    fireEvent.change(screen.getByLabelText('MRP (INR)'), {
      target: { value: '159.99' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create variant' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /could not be confirmed/i,
      ),
    );
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Different' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create variant' }));
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Red Medium' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create variant' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0]).toEqual(save.mock.calls[0][0]);
  });

  it('prevents duplicate variant submits while a response is pending', async () => {
    const save = vi.fn(() => new Promise<void>(() => {}));
    render(
      <VariantForm
        productId="prd_abc"
        record={null}
        session={session}
        pending={false}
        onSave={save}
        onClose={vi.fn()}
      />,
      { wrapper },
    );
    fireEvent.change(screen.getByLabelText('SKU'), {
      target: { value: 'red_m' },
    });
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Red Medium' },
    });
    fireEvent.change(screen.getByLabelText('Selling price (INR)'), {
      target: { value: '129.99' },
    });
    fireEvent.change(screen.getByLabelText('MRP (INR)'), {
      target: { value: '159.99' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create variant' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Creating…' }));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('product lifecycle', () => {
  it('requires confirmation and uses expected revision for publication', async () => {
    const publish = vi.fn(async (request: object) => {
      expect(request).toBeDefined();
    });
    const confirmed = vi.fn();
    render(
      <ProductLifecycle
        product={product}
        session={session}
        pending={false}
        onPublish={publish}
        onArchive={vi.fn()}
        onConfirmed={confirmed}
      />,
      { wrapper },
    );
    expect(
      screen.getByText(/Zero stock alone does not block publication/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish product' }));
    expect(publish).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm publication' }),
    );
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    expect(publish.mock.calls[0][0]).toMatchObject({
      productId: 'prd_abc',
      expectedRevision: 2,
    });
    expect(confirmed).toHaveBeenCalledWith(
      'Product published by the trusted backend.',
    );
  });

  it('reports dependency rejection and keeps archived records read-only', async () => {
    const archive = vi.fn().mockRejectedValue(new CatalogFailure('restricted'));
    const first = render(
      <ProductLifecycle
        product={product}
        session={session}
        pending={false}
        onPublish={vi.fn()}
        onArchive={archive}
        onConfirmed={vi.fn()}
      />,
      { wrapper },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Archive product' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm archival' }));
    await waitFor(() =>
      expect(
        screen.getByText(/catalog dependency or prerequisite blocks/i),
      ).toBeInTheDocument(),
    );
    first.unmount();
    render(
      <ProductLifecycle
        product={{ ...product, status: 'ARCHIVED' }}
        session={session}
        pending={false}
        onPublish={vi.fn()}
        onArchive={vi.fn()}
        onConfirmed={vi.fn()}
      />,
      { wrapper },
    );
    expect(
      screen.queryByRole('button', { name: 'Publish product' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Archive product' }),
    ).not.toBeInTheDocument();
  });

  it('archives only after confirmation and retains the same operation ID for uncertain retry', async () => {
    const archive = vi
      .fn()
      .mockRejectedValueOnce(new CatalogFailure('uncertain'))
      .mockResolvedValueOnce(undefined);
    const confirmed = vi.fn();
    render(
      <ProductLifecycle
        product={product}
        session={session}
        pending={false}
        onPublish={vi.fn()}
        onArchive={archive}
        onConfirmed={confirmed}
      />,
      { wrapper },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Archive product' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm archival' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /could not be confirmed/i,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm archival' }));
    await waitFor(() => expect(archive).toHaveBeenCalledTimes(2));
    expect(archive.mock.calls[1][0]).toEqual(archive.mock.calls[0][0]);
    expect(confirmed).toHaveBeenCalledWith(
      'Product archived by the trusted backend.',
    );
  });
});
