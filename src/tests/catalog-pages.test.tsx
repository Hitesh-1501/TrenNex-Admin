import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BrandsPage } from '@/features/brands';
import { useBrands } from '@/features/brands/hooks/useBrands';
import { CatalogViewProvider, useCatalogView } from '@/features/catalog-view';
import { catalogOwner } from '@/lib/catalog/catalog';

vi.mock('@/features/brands/hooks/useBrands', () => ({ useBrands: vi.fn() }));
const identity = vi.hoisted(() => ({
  uid: 'admin',
  grantVersion: 1,
  verifying: false,
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ session: { user: { uid: identity.uid } } }),
}));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    state: identity.verifying
      ? { status: 'verifying', session: null }
      : {
          status: 'authorized',
          session: {
            uid: identity.uid,
            grantVersion: identity.grantVersion,
            scopes: ['catalog'],
          },
        },
  }),
}));
function renderBrand() {
  return render(
    <CatalogViewProvider>
      <BrandsPage />
    </CatalogViewProvider>,
  );
}
const brand = {
  id: 'atlas',
  slug: 'atlas',
  name: 'Atlas',
  active: false,
  sortOrder: 1,
  revision: 1,
};
const mocked = vi.mocked(useBrands);
function result(items = [brand], nextCursor?: string) {
  return {
    query: {
      data: { schemaVersion: 1 as const, result: { items, nextCursor } },
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    },
    save: { isPending: false },
    active: { isPending: false },
    session: null,
    refresh: vi.fn(),
  } as unknown as ReturnType<typeof useBrands>;
}

describe('catalog page controls', () => {
  it('retains variant cursor and operation ID through routine verification, then isolates a new grant', () => {
    identity.uid = 'admin';
    identity.grantVersion = 1;
    identity.verifying = false;
    function Probe() {
      const { variantViews, setVariantViews, attempts, recordAttempt } =
        useCatalogView();
      return (
        <>
          <button
            onClick={() => {
              setVariantViews({
                prd_abc: { active: 'active', cursors: ['', 'cursor'], page: 1 },
              });
              recordAttempt('variantSave', {
                owner: catalogOwner({
                  uid: 'admin',
                  grantVersion: 1,
                  scopes: ['catalog'],
                }),
                signature: 'draft',
                operationId: 'same-operation',
                request: { productId: 'prd_abc' },
                record: null,
                status: 'uncertain',
              });
            }}
          >
            Set variant state
          </button>
          <span>{variantViews.prd_abc?.cursors[1] ?? 'no cursor'}</span>
          <span>{attempts.variantSave?.operationId ?? 'no attempt'}</span>
        </>
      );
    }
    const view = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Set variant state' }));
    expect(screen.getByText('cursor')).toBeInTheDocument();
    expect(screen.getByText('same-operation')).toBeInTheDocument();
    identity.verifying = true;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('cursor')).toBeInTheDocument();
    identity.verifying = false;
    identity.grantVersion = 2;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('no cursor')).toBeInTheDocument();
    expect(screen.getByText('no attempt')).toBeInTheDocument();
    identity.grantVersion = 1;
  });
  it('retains product filters through revalidation and clears them on a new grant', () => {
    identity.uid = 'admin';
    identity.grantVersion = 1;
    identity.verifying = false;
    function Probe() {
      const { products, setProducts } = useCatalogView();
      return (
        <>
          <span>
            {products.status}:{products.page}
          </span>
          <button
            onClick={() =>
              setProducts((current) => ({
                ...current,
                status: 'DRAFT',
                page: 2,
              }))
            }
          >
            Set product filters
          </button>
        </>
      );
    }
    const view = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Set product filters' }),
    );
    expect(screen.getByText('DRAFT:2')).toBeInTheDocument();
    identity.verifying = true;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('DRAFT:2')).toBeInTheDocument();
    identity.verifying = false;
    identity.grantVersion = 2;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('ACTIVE:0')).toBeInTheDocument();
    identity.grantVersion = 1;
  });
  it('retains an attempt during revalidation and clears it on a grant change', () => {
    identity.uid = 'admin';
    identity.grantVersion = 1;
    identity.verifying = false;
    function Probe() {
      const { attempts, recordAttempt } = useCatalogView();
      return (
        <>
          <button
            onClick={() =>
              recordAttempt('brandSave', {
                owner: catalogOwner({
                  uid: 'admin',
                  grantVersion: 1,
                  scopes: ['catalog'],
                }),
                signature: 'new-brand',
                operationId: 'operation-123',
                request: {},
                record: null,
                status: 'uncertain',
              })
            }
          >
            Record attempt
          </button>
          <span>{attempts.brandSave?.operationId ?? 'no attempt'}</span>
        </>
      );
    }
    const view = render(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Record attempt' }));
    expect(screen.getByText('operation-123')).toBeInTheDocument();
    identity.verifying = true;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('operation-123')).toBeInTheDocument();
    identity.verifying = false;
    identity.grantVersion = 2;
    view.rerender(
      <CatalogViewProvider>
        <Probe />
      </CatalogViewProvider>,
    );
    expect(screen.getByText('no attempt')).toBeInTheDocument();
    identity.grantVersion = 1;
  });
  it('resets view filters after a trusted grant change', () => {
    identity.grantVersion = 1;
    mocked.mockReturnValue(result());
    const view = renderBrand();
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'inactive' },
    });
    identity.grantVersion = 2;
    view.rerender(
      <CatalogViewProvider>
        <BrandsPage />
      </CatalogViewProvider>,
    );
    expect(screen.getByLabelText('Status')).toHaveValue('active');
    identity.grantVersion = 1;
  });
  it('keeps same-session filters when authorization temporarily unmounts the page', () => {
    mocked.mockReturnValue(result());
    function Harness() {
      const [visible, setVisible] = useState(true);
      return (
        <CatalogViewProvider>
          <button onClick={() => setVisible((value) => !value)}>
            Toggle page
          </button>
          {visible && <BrandsPage />}
        </CatalogViewProvider>
      );
    }
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'inactive' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Toggle page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toggle page' }));
    expect(screen.getByLabelText('Status')).toHaveValue('inactive');
  });
  it('uses cursor pagination and resets the cursor when the status changes', () => {
    mocked.mockReturnValue(result([brand], 'next-cursor'));
    renderBrand();
    expect(screen.getByRole('table')).toHaveTextContent('Atlas');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(mocked.mock.lastCall?.[0]).toMatchObject({ cursor: 'next-cursor' });
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'active' },
    });
    expect(mocked.mock.lastCall?.[0]).toMatchObject({ active: true });
    expect(mocked.mock.lastCall?.[0]).not.toHaveProperty('cursor');
    expect(screen.getByText('Page 1')).toBeInTheDocument();
  });
  it('shows an honest filtered empty state without a fabricated total', () => {
    mocked.mockReturnValue(result([]));
    renderBrand();
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'inactive' },
    });
    expect(
      screen.getByText('No brands match this status.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
  it('announces a transport failure with retry', () => {
    const refresh = vi.fn();
    mocked.mockReturnValue({
      ...result(),
      query: {
        data: undefined,
        isFetching: false,
        isError: true,
        error: new Error('private details'),
      },
      refresh,
    } as unknown as ReturnType<typeof useBrands>);
    renderBrand();
    expect(screen.getByRole('alert')).not.toHaveTextContent('private details');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
