import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { CatalogFailure } from '@/lib/catalog/catalog';
import { ProductDetailPage } from '../pages/ProductDetailPage';

const useProduct = vi.fn();
vi.mock('../hooks/useProducts', () => ({
  useProduct: (...args: unknown[]) => useProduct(...args),
}));
vi.mock('../hooks/useProductReferences', () => ({
  useProductReferences: () => ({ data: undefined }),
}));
vi.mock('@/features/catalog-view', () => ({
  useCatalogView: () => ({ attempts: {} }),
}));
const renderDetail = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/products/:productId" element={<ProductDetailPage />} />
        <Route path="/products" element={<h1>Products list</h1>} />
      </Routes>
    </MemoryRouter>,
  );

describe('product detail route', () => {
  it('shows back navigation and the section label, then returns to Products', async () => {
    const user = userEvent.setup();
    useProduct.mockReturnValue({
      session: null,
      query: { data: undefined, isFetching: true, isError: false },
      refresh: vi.fn(),
      save: { isPending: false },
    });
    const { container } = renderDetail('/products/prd_abc');
    const header = container.querySelector('.product-page .page-heading');
    expect(header?.querySelector('.product-back')).toHaveTextContent(
      'Products',
    );
    expect(header?.querySelector('.eyebrow')).toHaveTextContent(
      'CATALOG / STAGING',
    );
    await user.click(screen.getByRole('link', { name: 'Products' }));
    expect(
      screen.getByRole('heading', { name: 'Products list' }),
    ).toBeInTheDocument();
  });

  it('shows validated identity and honest draft media/price states without C4.5 controls', () => {
    useProduct.mockReturnValue({
      session: null,
      query: {
        data: {
          result: {
            product: {
              id: 'prd_abc',
              legacyId: 4,
              name: 'Lamp',
              status: 'DRAFT',
              revision: 1,
              thumbnail: null,
              images: [],
              categoryId: null,
              brandId: null,
              minPriceMinor: null,
              maxPriceMinor: null,
              updatedAt: null,
              availability: 'OUT_OF_STOCK',
              shortDescription: '',
              description: '',
              featured: false,
              newArrival: false,
              sortOrder: 0,
              tags: [],
              specifications: {},
              shippingInformation: '',
              warrantyInformation: '',
              returnPolicy: '',
            },
          },
        },
        isFetching: false,
        isError: false,
      },
      refresh: vi.fn(),
      save: { isPending: false },
    });
    renderDetail('/products/prd_abc');
    expect(
      screen.getByRole('heading', { name: 'Lamp', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Price unavailable')).toHaveLength(2);
    expect(screen.getByText('No approved image')).toBeInTheDocument();
    expect(screen.getByText('Edit product metadata')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /publish|archive|variant/i }),
    ).not.toBeInTheDocument();
  });

  it('shows not-found and invalid-identifier states', () => {
    useProduct.mockReturnValue({
      session: null,
      query: {
        data: undefined,
        isFetching: false,
        isError: true,
        error: new CatalogFailure('not-found'),
      },
      refresh: vi.fn(),
      save: { isPending: false },
    });
    const first = renderDetail('/products/prd_missing');
    expect(screen.getByText(/record was not found/i)).toBeInTheDocument();
    first.unmount();
    renderDetail('/products/invalid!');
    expect(
      screen.getByText('The product identifier is invalid.'),
    ).toBeInTheDocument();
  });
});
