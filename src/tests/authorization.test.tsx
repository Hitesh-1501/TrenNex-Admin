import { act, render, screen, waitFor } from '@testing-library/react';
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

  it('hides the workspace during revalidation and fails closed on revocation', async () => {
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
      await screen.findByRole('heading', {
        name: 'Verifying administrator access…',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Administrator workspace' }),
    ).not.toBeInTheDocument();
    await act(async () => pending.reject(new AuthorizationFailure('denied')));
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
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
