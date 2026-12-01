import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { StagingAuthRoutes } from '@/routes/AuthenticationGate';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { AuthProvider } from '@/features/auth/context/AuthProvider';
import { AuthorizationProvider } from '@/features/authorization/context/AuthorizationProvider';
import { AuthorizationFailure } from '@/features/authorization/services/authorization.service';
import type { AuthorizationClient } from '@/features/authorization/types/authorization.types';
import type {
  AuthClient,
  SessionIdentity,
} from '@/features/auth/types/auth.types';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function SessionProbe() {
  const { session } = useAuth();
  return (
    <output data-testid="session-uid" hidden>
      {session.user?.uid ?? ''}
    </output>
  );
}

function fixture(path = '/login') {
  let listener: ((user: SessionIdentity | null) => void) | undefined;
  const unsubscribe = vi.fn();
  const client: AuthClient = {
    subscribe: vi.fn((callback) => {
      listener = callback;
      return unsubscribe;
    }),
    signIn: vi.fn(async () => ({ uid: 'user-a', email: 'staff@example.test' })),
    sendReset: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
  };
  const createClient = vi.fn(async () => client);
  const authorizationClient: AuthorizationClient = {
    verify: vi.fn(async () => {
      throw new AuthorizationFailure('denied');
    }),
    subscribeTokenChanges: vi.fn(() => vi.fn()),
  };
  const createAuthorizationClient = vi.fn(async () => authorizationClient);
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider createClient={createClient}>
        <AuthorizationProvider createClient={createAuthorizationClient}>
          <StagingAuthRoutes />
          <SessionProbe />
        </AuthorizationProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
  return {
    client,
    createClient,
    authorizationClient,
    unsubscribe,
    view,
    emit: (user: SessionIdentity | null) => act(() => listener?.(user)),
  };
}

describe('staging authentication boundary', () => {
  it('holds a protected route during restoration, then denies a signed-out user', async () => {
    const auth = fixture('/products');
    expect(screen.getByText(/secure session initializes/i)).toBeInTheDocument();
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalledTimes(1));
    auth.emit(null);
    expect(
      await screen.findByRole('heading', { name: 'Welcome to the studio.' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/deliberate home for product/i),
    ).not.toBeInTheDocument();
    auth.view.unmount();
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('never exposes dashboard or component preview after session restoration', async () => {
    const auth = fixture('/components');
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit({ uid: 'user-a', email: 'staff@example.test' });
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/an active administrator grant was not verified/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/made for clear decisions/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/good work starts/i)).not.toBeInTheDocument();
  });

  it('clears identity on logout and ignores a late auth callback', async () => {
    const auth = fixture('/authorization-pending');
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit({ uid: 'user-a', email: 'staff@example.test' });
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(auth.client.signOut).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('heading', { name: 'Welcome to the studio.' }),
    ).toBeInTheDocument();
    auth.emit({ uid: 'user-a', email: 'staff@example.test' });
    expect(
      screen.queryByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).not.toBeInTheDocument();
  });

  it('does not restore a stale sign-in after logout', async () => {
    const auth = fixture();
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const pending = deferred<SessionIdentity>();
    vi.mocked(auth.client.signIn).mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText('Email address'),
      'staff@example.test',
    );
    await user.type(screen.getByLabelText('Password'), 'passphrase');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    auth.emit({ uid: 'user-a', email: 'staff@example.test' });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await act(async () =>
      pending.resolve({ uid: 'user-a', email: 'staff@example.test' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Welcome to the studio.' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).not.toBeInTheDocument();
  });

  it('replaces an account identity without granting management access', async () => {
    const auth = fixture('/');
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit({ uid: 'user-a', email: 'first@example.test' });
    auth.emit({ uid: 'user-b', email: 'second@example.test' });
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/good work starts/i)).not.toBeInTheDocument();
  });

  it('keeps a newer account when an earlier sign-in resolves late', async () => {
    const auth = fixture();
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const pending = deferred<SessionIdentity>();
    vi.mocked(auth.client.signIn).mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText('Email address'),
      'first@example.test',
    );
    await user.type(screen.getByLabelText('Password'), 'passphrase');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    auth.emit({ uid: 'user-b', email: 'second@example.test' });
    await act(async () =>
      pending.resolve({ uid: 'user-a', email: 'first@example.test' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('session-uid')).toHaveTextContent('user-b');
    expect(auth.client.signOut).not.toHaveBeenCalled();
  });

  it('validates fields, toggles password visibility and prevents duplicate submission', async () => {
    const auth = fixture();
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      screen.getByText('Enter a valid email address.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Email address'),
      'staff@example.test',
    );
    await user.type(screen.getByLabelText('Password'), 'passphrase');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    const pending = deferred<SessionIdentity>();
    vi.mocked(auth.client.signIn).mockReturnValueOnce(pending.promise);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled();
    expect(auth.client.signIn).toHaveBeenCalledTimes(1);
    await act(async () =>
      pending.resolve({ uid: 'user-a', email: 'staff@example.test' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Administrator access is unavailable.',
      }),
    ).toBeInTheDocument();
  });

  it('uses a generic credential error and a retryable network error', async () => {
    const auth = fixture();
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText('Email address'),
      'staff@example.test',
    );
    await user.type(screen.getByLabelText('Password'), 'passphrase');
    vi.mocked(auth.client.signIn)
      .mockRejectedValueOnce({ code: 'auth/user-not-found' })
      .mockRejectedValueOnce({ code: 'auth/network-request-failed' });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText(/check your email and password/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/user-not-found/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText(/network connection failed/i),
    ).toBeInTheDocument();
  });

  it('shows generic reset confirmation even for an unknown account', async () => {
    const auth = fixture('/forgot-password');
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(
      screen.getByText('Enter a valid email address.'),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Email address'),
      'unknown@example.test',
    );
    vi.mocked(auth.client.sendReset).mockRejectedValueOnce({
      code: 'auth/user-not-found',
    });
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(
      await screen.findByText(/if an account exists for that email/i),
    ).toBeInTheDocument();
    expect(auth.client.sendReset).toHaveBeenCalledTimes(1);
  });

  it('allows a reset retry after network failure', async () => {
    const auth = fixture('/forgot-password');
    await waitFor(() => expect(auth.client.subscribe).toHaveBeenCalled());
    auth.emit(null);
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText('Email address'),
      'staff@example.test',
    );
    vi.mocked(auth.client.sendReset).mockRejectedValueOnce({
      code: 'auth/network-request-failed',
    });
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(
      await screen.findByText(/network connection failed/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(
      await screen.findByText(/if an account exists for that email/i),
    ).toBeInTheDocument();
    expect(auth.client.sendReset).toHaveBeenCalledTimes(2);
  });

  it('fails closed when Auth initialization fails', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          createClient={async () => {
            throw new Error('private failure');
          }}
        >
          <StagingAuthRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Authentication unavailable.',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/private failure/i)).not.toBeInTheDocument();
  });
});
