import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { BrandForm } from '@/features/brands/components/BrandForm';
import { CategoryForm } from '@/features/categories/components/CategoryForm';
import { CatalogFailure } from '@/lib/catalog/catalog';
import type { AdminSession } from '@/features/authorization';
import { listCategories } from '@/features/categories/services/categories.service';
import { CatalogViewProvider } from '@/features/catalog-view';

const authorization = vi.hoisted(() => ({ failClosed: vi.fn() }));
vi.mock('@/features/media', () => ({ ApprovedAssetPicker: () => null }));
vi.mock('@/features/authorization', () => ({
  useAuthorization: () => ({
    failClosed: authorization.failClosed,
    state: {
      status: 'authorized',
      session: { uid: 'admin', grantVersion: 1, scopes: ['catalog'] },
    },
  }),
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ session: { user: { uid: 'admin' } } }),
}));
vi.mock('@/features/categories/services/categories.service', () => ({
  listCategories: vi.fn(async () => ({
    schemaVersion: 1,
    result: {
      items: [
        {
          id: 'approved',
          slug: 'approved',
          name: 'Approved root',
          active: true,
          sortOrder: 1,
          revision: 2,
          parentId: null,
          level: 0,
          description: 'Source description',
          icon: {
            storagePath: 'catalog/categories/approved.png',
            url: 'https://example.test/approved.png',
            altText: 'Approved icon',
          },
        },
      ],
    },
  })),
}));
const session: AdminSession = {
  schemaVersion: 1,
  uid: 'admin',
  role: 'admin',
  scopes: ['catalog'],
  grantVersion: 1,
  verifiedAt: 1,
};

describe('catalog forms', () => {
  it('discovers approved child-category icons outside the root selector', async () => {
    const original = vi.mocked(listCategories).getMockImplementation();
    const source = {
      id: 'child-icon',
      slug: 'child-icon',
      name: 'Approved child',
      active: false,
      sortOrder: 2,
      revision: 1,
      parentId: 'approved',
      level: 1,
      description: '',
      icon: {
        storagePath: 'catalog/categories/child.png',
        url: 'https://example.test/child.png',
        altText: 'Child icon',
      },
    };
    vi.mocked(listCategories).mockImplementation(async (request) => ({
      schemaVersion: 1,
      result: { items: request.parentId === null ? [] : [source] },
    }));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <CategoryForm
          record={null}
          session={session}
          pending={false}
          onSave={vi.fn()}
          onClose={() => {}}
        />
      </QueryClientProvider>,
      { wrapper: CatalogViewProvider },
    );
    expect(
      await screen.findByRole('option', { name: 'Approved child' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Copy approved icon from')).toContainElement(
      screen.getByRole('option', { name: 'Approved child' }),
    );
    expect(
      screen
        .getByLabelText('Parent category')
        .querySelector('option[value="child-icon"]'),
    ).toBeNull();
    vi.mocked(listCategories).mockImplementation(original!);
  });
  it('fails closed when the bounded icon-source query is denied', async () => {
    authorization.failClosed.mockClear();
    vi.mocked(listCategories).mockRejectedValueOnce(
      new CatalogFailure('denied'),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <CategoryForm
          record={null}
          session={session}
          pending={false}
          onSave={vi.fn()}
          onClose={() => {}}
        />
      </QueryClientProvider>,
      { wrapper: CatalogViewProvider },
    );
    await waitFor(() =>
      expect(authorization.failClosed).toHaveBeenCalledWith('denied'),
    );
  });
  it('retains the identical brand operation after an uncertain response', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new CatalogFailure('uncertain'))
      .mockResolvedValueOnce(undefined);
    const close = vi.fn();
    render(
      <BrandForm
        record={null}
        session={session}
        pending={false}
        onSave={save}
        onClose={close}
      />,
      { wrapper: CatalogViewProvider },
    );
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'New brand' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create brand' }));
    await screen.findByText(/result could not be confirmed/i);
    fireEvent.click(screen.getByRole('button', { name: 'Create brand' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
    expect(save.mock.calls[0][0].operationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(close).toHaveBeenCalledOnce();
  });
  it('submits only supported category fields and a selected approved-icon source', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <CategoryForm
          record={null}
          session={session}
          pending={false}
          onSave={save}
          onClose={() => {}}
        />
      </QueryClientProvider>,
      { wrapper: CatalogViewProvider },
    );
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Child' },
    });
    await waitFor(() =>
      expect(
        screen.getAllByRole('option', { name: 'Approved root' }),
      ).toHaveLength(2),
    );
    fireEvent.change(screen.getByLabelText('Parent category'), {
      target: { value: 'approved' },
    });
    fireEvent.change(screen.getByLabelText('Copy approved icon from'), {
      target: { value: 'approved' },
    });
    expect(screen.getByRole('img', { name: 'Approved icon' })).toHaveAttribute(
      'src',
      'https://example.test/approved.png',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create category' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0].patch).toEqual({
      name: 'Child',
      sortOrder: 0,
      parentId: 'approved',
      iconSourceCategoryId: 'approved',
    });
  });
  it('prefills and preserves an unchanged existing brand description', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(
      <BrandForm
        record={{
          id: 'atlas',
          slug: 'atlas',
          name: 'Atlas',
          active: false,
          sortOrder: 4,
          revision: 7,
          description: 'Existing copy',
        }}
        session={session}
        pending={false}
        onSave={save}
        onClose={() => {}}
      />,
      { wrapper: CatalogViewProvider },
    );
    expect(screen.getByLabelText('Description')).toHaveValue('Existing copy');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0]).toMatchObject({
      brandId: 'atlas',
      expectedRevision: 7,
      patch: { name: 'Atlas', sortOrder: 4 },
    });
    expect(save.mock.calls[0][0].patch).not.toHaveProperty('description');
  });
  it('allows explicit description clearing', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(
      <BrandForm
        record={{
          id: 'atlas',
          slug: 'atlas',
          name: 'Atlas',
          active: false,
          sortOrder: 4,
          revision: 7,
          description: 'Existing copy',
        }}
        session={session}
        pending={false}
        onSave={save}
        onClose={() => {}}
      />,
      { wrapper: CatalogViewProvider },
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Clear existing description' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0].patch.description).toBe('');
  });
  it('prefills category metadata and preserves icon and description on unrelated edits', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const record = {
      id: 'tops',
      slug: 'tops',
      name: 'Tops',
      active: true,
      sortOrder: 2,
      revision: 4,
      parentId: null,
      level: 0,
      description: 'Existing category copy',
      icon: {
        storagePath: 'catalog/categories/tops.png',
        url: 'https://example.test/tops.png',
        altText: 'Tops icon',
      },
    };
    render(
      <QueryClientProvider client={client}>
        <CategoryForm
          record={record}
          session={session}
          pending={false}
          onSave={save}
          onClose={() => {}}
        />
      </QueryClientProvider>,
      { wrapper: CatalogViewProvider },
    );
    expect(screen.getByLabelText('Description')).toHaveValue(
      'Existing category copy',
    );
    expect(screen.getByRole('img', { name: 'Tops icon' })).toHaveAttribute(
      'src',
      'https://example.test/tops.png',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0].patch).not.toHaveProperty('description');
    expect(save.mock.calls[0][0].patch).not.toHaveProperty(
      'iconSourceCategoryId',
    );
  });
  it('retains an in-progress create request through a routine page unmount', async () => {
    let rejectFirst: ((error: unknown) => void) | undefined;
    const save = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValueOnce(undefined);
    function Harness() {
      const [visible, setVisible] = useState(true);
      return (
        <CatalogViewProvider>
          <button onClick={() => setVisible((value) => !value)}>
            Toggle page
          </button>
          {visible && (
            <BrandForm
              record={null}
              session={session}
              pending={false}
              onSave={save}
              onClose={() => {}}
            />
          )}
        </CatalogViewProvider>
      );
    }
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Recovered brand' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create brand' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: 'Toggle page' }));
    await act(async () => {
      rejectFirst?.(new CatalogFailure('uncertain'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Toggle page' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Recovered brand');
    fireEvent.click(screen.getByRole('button', { name: 'Create brand' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0]).toEqual(save.mock.calls[0][0]);
  });
});
