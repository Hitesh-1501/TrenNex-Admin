import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/auth/context/AuthProvider';
import type {
  AuthClient,
  SessionIdentity,
} from '@/features/auth/types/auth.types';
import { AuthorizationProvider } from '@/features/authorization/context/AuthorizationProvider';
import { AuthorizationFailure } from '@/features/authorization/services/authorization.service';
import type {
  AdminSession,
  AuthorizationClient,
} from '@/features/authorization/types/authorization.types';
import { StagingAuthRoutes } from '@/routes/AuthenticationGate';
import { getProduct } from '@/features/products/services/products.service';
import { listCategories } from '@/features/categories/services/categories.service';
import { listBrands } from '@/features/brands/services/brands.service';

vi.mock(
  '@/features/categories/services/categories.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/categories/services/categories.service')
    >()),
    listCategories: vi.fn(async () => ({
      schemaVersion: 1,
      result: { items: [] },
    })),
  }),
);
vi.mock(
  '@/features/brands/services/brands.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/brands/services/brands.service')
    >()),
    listBrands: vi.fn(async () => ({
      schemaVersion: 1,
      result: { items: [] },
    })),
  }),
);
vi.mock(
  '@/features/products/services/products.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/products/services/products.service')
    >()),
    getProduct: vi.fn(),
  }),
);
vi.mock(
  '@/features/products/variants/services/variants.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/products/variants/services/variants.service')
    >()),
    listVariants: vi.fn(async () => ({
      schemaVersion: 1,
      result: { items: [] },
    })),
  }),
);
vi.mock('@/features/products/hooks/useApprovedMedia', () => ({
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

const admin = (
  uid = 'admin-a',
  scopes: AdminSession['scopes'] = ['catalog'],
  grantVersion = 1,
): AdminSession => ({
  schemaVersion: 1,
  uid,
  role: 'admin',
  scopes,
  grantVersion,
  verifiedAt: 1700000000000,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function fixture(
  path = '/',
  verify = vi.fn(async (uid: string) => admin(uid)),
) {
  let authListener: ((user: SessionIdentity | null) => void) | undefined;
  let tokenListener: (() => void) | undefined;
  const unsubscribeAuth = vi.fn();
  const unsubscribeToken = vi.fn();
  const authClient: AuthClient = {
    subscribe: vi.fn((listener) => {
      authListener = listener;
      return unsubscribeAuth;
    }),
    signIn: vi.fn(),
    sendReset: vi.fn(),
    signOut: vi.fn(async () => undefined),
  };
  const authorizationClient: AuthorizationClient = {
    verify,
    subscribeTokenChanges: vi.fn((_uid, listener) => {
      tokenListener = listener;
      return unsubscribeToken;
    }),
  };
  const createAuthClient = vi.fn(async () => authClient);
  const createAuthorizationClient = vi.fn(async () => authorizationClient);
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider createClient={createAuthClient}>
        <AuthorizationProvider createClient={createAuthorizationClient}>
          <StagingAuthRoutes />
        </AuthorizationProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
  return {
    view,
    verify,
    authClient,
    authorizationClient,
    unsubscribeAuth,
    unsubscribeToken,
    emit: (user: SessionIdentity | null) => act(() => authListener?.(user)),
    tokenChanged: () => act(() => tokenListener?.()),
  };
}

async function restore(
  f: ReturnType<typeof fixture>,
  uid = 'admin-a',
  email = 'admin@example.test',
) {
  await waitFor(() => expect(f.authClient.subscribe).toHaveBeenCalled());
  f.emit({ uid, email });
}

describe('trusted authorization and protected routes', () => {
  it('verifies restored identity before mounting the workspace and filters navigation', async () => {
    const pending = deferred<AdminSession>();
    const f = fixture(
      '/',
      vi.fn(() => pending.promise),
    );
    await restore(f);
    expect(
      await screen.findByText(/workspace will open after the server confirms/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Administrator workspace' }),
    ).not.toBeInTheDocument();
    await act(async () => pending.resolve(admin('admin-a', ['catalog'])));
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(nav).toHaveTextContent('Products');
    expect(nav).not.toHaveTextContent('Orders');
    expect(nav).not.toHaveTextContent('Component library');
    expect(screen.getByText('admin@example.test')).toBeInTheDocument();
    expect(screen.getByText('STAGING')).toBeInTheDocument();
  });

  it('blocks direct access to a route outside granted scopes', async () => {
    const f = fixture('/orders');
    await restore(f);
    expect(
      await screen.findByRole('heading', {
        name: 'This area is outside your permissions.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('No business data is read or changed on this page.'),
    ).not.toBeInTheDocument();
  });

  it('does not mount showcase or login preview in staging', async () => {
    const f = fixture('/components');
    await restore(f);
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/component library preview/i),
    ).not.toBeInTheDocument();
  });

  it('denies a direct banner URL to a catalog-only grant', async () => {
    const f = fixture(
      '/banners/new',
      vi.fn(async (uid: string) => admin(uid, ['catalog'])),
    );
    await restore(f);
    expect(
      await screen.findByRole('heading', {
        name: 'This area is outside your permissions.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Create banner draft' }),
    ).not.toBeInTheDocument();
  });

  it('denies a normal identity and handles an unavailable service with retry', async () => {
    const verify = vi
      .fn()
      .mockRejectedValueOnce(new AuthorizationFailure('unavailable'))
      .mockResolvedValueOnce(admin());
    const f = fixture('/', verify);
    await restore(f);
    expect(
      await screen.findByRole('heading', {
        name: 'Authorization unavailable.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Administrator workspace' }),
    ).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Retry verification' }));
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
  });

  it('shows access denied for a rejected grant and expires an invalidated session', async () => {
    const verify = vi
      .fn()
      .mockRejectedValueOnce(new AuthorizationFailure('denied'))
      .mockRejectedValueOnce(new AuthorizationFailure('expired'));
    const f = fixture('/', verify);
    await restore(f);
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
    f.tokenChanged();
    expect(
      await screen.findByRole('heading', { name: 'Session expired.' }),
    ).toBeInTheDocument();
  });

  it('keeps the workspace mounted during revalidation and fails closed on revocation', async () => {
    const pending = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin())
      .mockReturnValueOnce(pending.promise);
    const f = fixture('/', verify);
    await restore(f);
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
    f.tokenChanged();
    expect(
      screen.getByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Verifying administrator access…'),
    ).not.toBeInTheDocument();
    await act(async () => pending.reject(new AuthorizationFailure('denied')));
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
  });

  it('preserves the unsaved product draft through the 45-second periodic check', async () => {
    const intervalSpy = vi.spyOn(window, 'setInterval');
    let dateSpy: ReturnType<typeof vi.spyOn> | undefined;
    try {
      const pending = deferred<AdminSession>();
      const verify = vi
        .fn()
        .mockResolvedValueOnce(admin('admin-a', ['catalog', 'orders']))
        .mockReturnValueOnce(pending.promise);
      const f = fixture('/products/new', verify);
      await restore(f);
      const name = await screen.findByLabelText('Name');
      const media = screen.getByLabelText('Find an approved source product');
      fireEvent.change(name, { target: { value: 'Unsaved copper lamp' } });
      fireEvent.change(media, { target: { value: 'Existing media' } });
      const editor = screen.getByRole('region', { name: 'Create draft' });
      await waitFor(() => expect(listCategories).toHaveBeenCalled());
      await waitFor(() => expect(listBrands).toHaveBeenCalled());
      const categoryReads = vi.mocked(listCategories).mock.calls.length;
      const brandReads = vi.mocked(listBrands).mock.calls.length;
      const tick = intervalSpy.mock.calls.find(
        ([, delay]) => delay === 5000,
      )?.[0];
      expect(tick).toBeTypeOf('function');
      const now = Date.now();
      dateSpy = vi.spyOn(Date, 'now').mockReturnValue(now + 50_000);
      act(() => {
        if (typeof tick === 'function') tick();
      });
      expect(verify).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('region', { name: 'Create draft' })).toBe(editor);
      expect(screen.getByLabelText('Name')).toBe(name);
      expect(name).toHaveValue('Unsaved copper lamp');
      expect(media).toHaveValue('Existing media');
      expect(listCategories).toHaveBeenCalledTimes(categoryReads);
      expect(listBrands).toHaveBeenCalledTimes(brandReads);
      expect(
        screen.queryByText('Verifying administrator access…'),
      ).not.toBeInTheDocument();
      await act(async () =>
        pending.resolve(admin('admin-a', ['orders', 'catalog'])),
      );
      expect(screen.getByRole('region', { name: 'Create draft' })).toBe(editor);
      expect(name).toHaveValue('Unsaved copper lamp');
      expect(media).toHaveValue('Existing media');
      expect(listCategories).toHaveBeenCalledTimes(categoryReads);
      expect(listBrands).toHaveBeenCalledTimes(brandReads);
    } finally {
      dateSpy?.mockRestore();
      intervalSpy.mockRestore();
    }
  });

  it.each([
    ['/categories', 'Add Category', 'Add category'],
    ['/brands', 'Add Brand', 'Add brand'],
  ])(
    'keeps an open %s form mounted across unchanged authorization',
    async (path, button, title) => {
      const pending = deferred<AdminSession>();
      const verify = vi
        .fn()
        .mockResolvedValueOnce(admin())
        .mockReturnValueOnce(pending.promise);
      const f = fixture(path, verify);
      await restore(f);
      await userEvent
        .setup()
        .click(await screen.findByRole('button', { name: button }));
      const dialog = screen.getByRole('dialog', { name: title });
      const name = within(dialog).getByLabelText('Name');
      fireEvent.change(name, { target: { value: 'Unsaved catalog entry' } });
      f.tokenChanged();
      expect(screen.getByRole('dialog', { name: title })).toBe(dialog);
      await act(async () => pending.resolve(admin()));
      expect(screen.getByRole('dialog', { name: title })).toBe(dialog);
      expect(name).toHaveValue('Unsaved catalog entry');
    },
  );

  it('keeps an open variant form mounted across unchanged authorization', async () => {
    vi.mocked(getProduct).mockResolvedValue({
      schemaVersion: 1,
      result: {
        product: {
          id: 'prd_abc',
          legacyId: 4,
          name: 'Lamp',
          status: 'DRAFT',
          revision: 1,
          slug: 'lamp',
          thumbnail: null,
          images: [],
          categoryId: null,
          brandId: null,
          minPriceMinor: null,
          maxPriceMinor: null,
          minMrpMinor: null,
          discountPercent: 0,
          updatedAt: null,
          publishedAt: null,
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
    } as Awaited<ReturnType<typeof getProduct>>);
    const pending = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin())
      .mockReturnValueOnce(pending.promise);
    const f = fixture('/products/prd_abc', verify);
    await restore(f);
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Add variant' }));
    const dialog = screen.getByRole('dialog', { name: 'Create variant' });
    const name = within(dialog).getByLabelText('Name');
    fireEvent.change(name, { target: { value: 'Unsaved variant' } });
    f.tokenChanged();
    expect(screen.getByRole('dialog', { name: 'Create variant' })).toBe(dialog);
    await act(async () => pending.resolve(admin()));
    expect(screen.getByRole('dialog', { name: 'Create variant' })).toBe(dialog);
    expect(name).toHaveValue('Unsaved variant');
  });

  it('removes protected content after an unavailable background check', async () => {
    const pending = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin())
      .mockReturnValueOnce(pending.promise);
    const f = fixture('/products/new', verify);
    await restore(f);
    const name = await screen.findByLabelText('Name');
    fireEvent.change(name, { target: { value: 'Not saved' } });
    f.tokenChanged();
    expect(name).toBeInTheDocument();
    await act(async () =>
      pending.reject(new AuthorizationFailure('unavailable')),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Authorization unavailable.',
      }),
    ).toBeInTheDocument();
    expect(name).not.toBeInTheDocument();
  });

  it('removes an open product form when catalog permission is removed', async () => {
    const pending = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin())
      .mockReturnValueOnce(pending.promise);
    const f = fixture('/products/new', verify);
    await restore(f);
    const name = await screen.findByLabelText('Name');
    fireEvent.change(name, { target: { value: 'Unsaved draft' } });
    f.tokenChanged();
    await act(async () => pending.resolve(admin('admin-a', ['orders'], 2)));
    expect(name).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', {
        name: 'This area is outside your permissions.',
      }),
    ).toBeInTheDocument();
  });

  it('hides the previous account immediately during an account switch', async () => {
    const oldCheck = deferred<AdminSession>();
    const newCheck = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin('admin-a'))
      .mockReturnValueOnce(oldCheck.promise)
      .mockReturnValueOnce(newCheck.promise);
    const f = fixture('/products/new', verify);
    await restore(f);
    const name = await screen.findByLabelText('Name');
    fireEvent.change(name, { target: { value: 'Old account draft' } });
    f.tokenChanged();
    f.emit({ uid: 'admin-b', email: 'second@example.test' });
    expect(name).not.toBeInTheDocument();
    expect(screen.queryByText('Old account draft')).not.toBeInTheDocument();
    await act(async () => oldCheck.resolve(admin('admin-a')));
    expect(name).not.toBeInTheDocument();
    await waitFor(() => expect(verify).toHaveBeenCalledWith('admin-b'));
    await act(async () => newCheck.resolve(admin('admin-b')));
    expect(await screen.findByLabelText('Name')).toHaveValue('');
  });

  it('replaces the workspace when grant version and scopes change', async () => {
    const verify = vi
      .fn()
      .mockResolvedValueOnce(admin('admin-a', ['catalog'], 1))
      .mockResolvedValueOnce(admin('admin-a', ['orders'], 2));
    const f = fixture('/', verify);
    await restore(f);
    const firstNav = await screen.findByRole('navigation', {
      name: 'Main navigation',
    });
    expect(firstNav).toHaveTextContent('Products');
    f.tokenChanged();
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(2));
    const newNav = await screen.findByRole('navigation', {
      name: 'Main navigation',
    });
    expect(newNav).toHaveTextContent('Orders');
    expect(newNav).not.toHaveTextContent('Products');
    expect(newNav).not.toBe(firstNav);
  });

  it('does not restore access after logout or account switching when a response arrives late', async () => {
    const a = deferred<AdminSession>();
    const b = deferred<AdminSession>();
    const verify = vi.fn((uid: string) =>
      uid === 'admin-a' ? a.promise : b.promise,
    );
    const f = fixture('/', verify);
    await restore(f);
    await waitFor(() => expect(verify).toHaveBeenCalledWith('admin-a'));
    f.emit({ uid: 'admin-b', email: 'second@example.test' });
    await waitFor(() => expect(verify).toHaveBeenCalledWith('admin-b'));
    await act(async () => b.resolve(admin('admin-b', ['orders'])));
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
    await act(async () => a.resolve(admin('admin-a', ['catalog'])));
    expect(screen.getByText('second@example.test')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' }),
    ).not.toHaveTextContent('Products');
    await userEvent
      .setup()
      .click(screen.getAllByRole('button', { name: 'Sign out' })[0]);
    expect(
      await screen.findByRole('heading', { name: 'Welcome to the studio.' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Administrator workspace' }),
    ).not.toBeInTheDocument();
    expect(f.authClient.signOut).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent checks and rechecks a token change before access', async () => {
    const first = deferred<AdminSession>();
    const verify = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(admin());
    const f = fixture('/', verify);
    await restore(f);
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(1));
    f.tokenChanged();
    f.tokenChanged();
    expect(verify).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(admin()));
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByRole('heading', { name: 'Administrator workspace' }),
    ).toBeInTheDocument();
  });

  it('cleans up the token observer and ignores a response after unmount', async () => {
    const pending = deferred<AdminSession>();
    const f = fixture(
      '/',
      vi.fn(() => pending.promise),
    );
    await restore(f);
    await waitFor(() => expect(f.verify).toHaveBeenCalled());
    f.view.unmount();
    await act(async () => pending.resolve(admin()));
    expect(f.unsubscribeToken).toHaveBeenCalled();
    expect(f.unsubscribeAuth).toHaveBeenCalled();
  });
});
