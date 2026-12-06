import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import {
  productDetailResponseSchema,
  productListSchema,
  type ProductDetail,
} from '@/lib/catalog/catalog';
import {
  buildProductPatch,
  parseSpecifications,
  parseTags,
} from '../utils/product-form';
import { normalizedPrefix, productPrice } from '../utils/product';
import { ProductList } from '../components/ProductList';
import { ProductsPage } from '../pages/ProductsPage';

const detail: ProductDetail = {
  id: 'prd_abc',
  legacyId: 12,
  name: 'Copper Lamp',
  status: 'DRAFT',
  categoryId: null,
  brandId: null,
  minPriceMinor: null,
  thumbnail: null,
  updatedAt: null,
  revision: 1,
  slug: 'copper-lamp',
  shortDescription: '',
  description: 'Existing description',
  tags: ['home'],
  specifications: { Material: 'Copper' },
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
const values = {
  name: detail.name,
  shortDescription: '',
  description: detail.description,
  categoryId: '',
  brandId: '',
  tagsText: 'home',
  specificationsText: 'Material: Copper',
  shippingInformation: '',
  warrantyInformation: '',
  returnPolicy: '',
  featured: false,
  newArrival: false,
  sortOrder: 0,
  sourceProductId: '',
};
const summary = {
  id: detail.id,
  legacyId: detail.legacyId,
  name: detail.name,
  status: detail.status,
  categoryId: detail.categoryId,
  brandId: detail.brandId,
  minPriceMinor: detail.minPriceMinor,
  thumbnail: detail.thumbnail,
  updatedAt: detail.updatedAt,
  revision: detail.revision,
};

describe('product callable contracts and draft changes', () => {
  it('validates allowlisted list/detail shapes and missing draft prices/media', () => {
    expect(
      productListSchema.parse({
        schemaVersion: 1,
        result: { items: [summary] },
      }).result.items[0].minPriceMinor,
    ).toBeNull();
    expect(
      productDetailResponseSchema.parse({
        schemaVersion: 1,
        result: { product: detail },
      }).result.product.description,
    ).toBe('Existing description');
    expect(
      productListSchema.safeParse({
        schemaVersion: 1,
        result: { items: [{ ...summary, inventoryQuantity: 4 }] },
      }).success,
    ).toBe(false);
    expect(
      productDetailResponseSchema.safeParse({
        schemaVersion: 1,
        result: { product: { ...detail, privateMetadata: true } },
      }).success,
    ).toBe(false);
    expect(
      productListSchema.safeParse({
        schemaVersion: 1,
        result: {
          items: [
            {
              ...summary,
              thumbnail: {
                storagePath: 'private/x.png',
                url: 'https://example.test/x',
                altText: 'x',
              },
            },
          ],
        },
      }).success,
    ).toBe(false);
  });

  it('preserves unchanged edit fields and allows explicit clearing', () => {
    expect(buildProductPatch(values, detail)).toEqual({});
    expect(buildProductPatch({ ...values, description: '' }, detail)).toEqual({
      description: '',
    });
    expect(
      buildProductPatch(
        { ...values, tagsText: '', specificationsText: '' },
        detail,
      ),
    ).toEqual({ tags: [], specifications: {} });
    expect(
      buildProductPatch({ ...values, sourceProductId: 'prd_source' }, detail),
    ).toEqual({ approvedMediaRef: { sourceProductId: 'prd_source' } });
    expect(buildProductPatch(values, null).name).toBe('Copper Lamp');
  });

  it('rejects unsupported tag and specification syntax and normalizes prefix search', () => {
    expect(() => parseTags('home, HOME')).toThrow();
    expect(() => parseSpecifications('__proto__: secret')).toThrow();
    expect(() => parseSpecifications('hasOwnProperty: secret')).toThrow();
    expect(normalizedPrefix('  CoPPer   Lamp ')).toBe('copper lamp');
    expect(productPrice(null)).toBe('Price unavailable');
  });

  it('renders draft unavailable states and detail links without lifecycle controls', () => {
    const item = productListSchema.parse({
      schemaVersion: 1,
      result: { items: [summary] },
    }).result.items[0];
    render(
      <MemoryRouter>
        <ProductList
          items={[item]}
          page={0}
          fetching={false}
          onPrevious={() => {}}
          onNext={() => {}}
          categoryNames={new Map()}
          brandNames={new Map()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Price unavailable')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View details' })).toHaveAttribute(
      'href',
      '/products/prd_abc',
    );
    expect(
      screen.queryByText(/publish|archive|variant/i),
    ).not.toBeInTheDocument();
  });
});

const mockProducts = vi.fn();
const mockSetProducts = vi.fn();
let view = {
  status: 'all' as 'all' | 'DRAFT' | 'ACTIVE' | 'ARCHIVED',
  categoryId: '',
  brandId: '',
  order: 'updatedDesc' as 'updatedDesc' | 'nameAsc',
  search: '',
  cursors: [''],
  page: 0,
};
vi.mock('../hooks/useProducts', () => ({
  useProducts: (...args: unknown[]) => mockProducts(...args),
}));
vi.mock('../hooks/useProductReferences', () => ({
  useProductReferences: () => ({ data: undefined }),
}));
vi.mock('@/features/catalog-view', () => ({
  useCatalogView: () => ({
    products: view,
    setProducts: mockSetProducts,
    attempts: {},
  }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({ failClosed: vi.fn() }),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useInfiniteQuery: () => ({
      data: { pages: [{ result: { items: [] } }] },
      hasNextPage: false,
      isError: false,
      error: null,
    }),
  };
});

describe('product page filters and states', () => {
  beforeEach(() => {
    view = {
      status: 'all',
      categoryId: '',
      brandId: '',
      order: 'updatedDesc',
      search: '',
      cursors: [''],
      page: 0,
    };
    mockSetProducts.mockReset();
    mockProducts.mockReset();
    mockProducts.mockReturnValue({
      session: null,
      query: {
        data: { result: { items: [] } },
        isFetching: false,
        isError: false,
      },
      refresh: vi.fn(),
    });
  });
  afterEach(() => vi.useRealTimers());

  it('resets cursors on status changes and enforces supported filter combinations', () => {
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'DRAFT' },
    });
    const update = mockSetProducts.mock.calls.at(-1)?.[0] as (
      current: typeof view,
    ) => typeof view;
    expect(
      update({
        ...view,
        page: 2,
        cursors: ['', 'old', 'next'],
        categoryId: 'cat',
      }),
    ).toMatchObject({
      status: 'DRAFT',
      page: 0,
      cursors: [''],
      categoryId: '',
    });
    expect(screen.getByLabelText('Category')).toBeDisabled();
  });

  it('debounces normalized name prefix search and resets pagination', () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    mockSetProducts.mockClear();
    fireEvent.change(screen.getByLabelText('Search product name'), {
      target: { value: ' COPPER ' },
    });
    act(() => vi.advanceTimersByTime(349));
    expect(mockSetProducts).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    const update = mockSetProducts.mock.calls.at(-1)?.[0] as (
      current: typeof view,
    ) => typeof view;
    expect(
      update({ ...view, page: 3, cursors: ['', 'old'], categoryId: 'cat' }),
    ).toMatchObject({
      search: 'copper',
      order: 'nameAsc',
      categoryId: '',
      page: 0,
      cursors: [''],
    });
  });

  it('passes supported status/category and status/brand combinations to the hook', () => {
    view = { ...view, status: 'ACTIVE', categoryId: 'cat_one' };
    const first = render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(mockProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ACTIVE',
        categoryId: 'cat_one',
        order: 'updatedDesc',
      }),
    );
    first.unmount();
    view = { ...view, categoryId: '', brandId: 'brand_one' };
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(mockProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'ACTIVE',
        brandId: 'brand_one',
        order: 'updatedDesc',
      }),
    );
  });

  it('shows an honest error state', () => {
    mockProducts.mockReturnValue({
      session: null,
      query: {
        data: undefined,
        isFetching: false,
        isError: true,
        error: new Error('offline'),
      },
      refresh: vi.fn(),
    });
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Catalog data unavailable')).toBeInTheDocument();
  });

  it('shows a noninteractive loading state before the first list result', () => {
    mockProducts.mockReturnValue({
      session: null,
      query: { data: undefined, isFetching: true, isError: false },
      refresh: vi.fn(),
    });
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading products…');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps an earlier list visible during refresh with a busy refresh control', () => {
    mockProducts.mockReturnValue({
      session: null,
      query: {
        data: { result: { items: [] } },
        isFetching: true,
        isError: false,
      },
      refresh: vi.fn(),
    });
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Refreshing products…',
    );
    expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
    expect(
      screen.queryByRole('status', { name: 'Loading products…' }),
    ).not.toBeInTheDocument();
  });
});
