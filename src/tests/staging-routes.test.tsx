import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import App from '@/app/App';
import { createStagingAuthClient } from '@/features/auth/services/auth.service';
import type { AuthClient } from '@/features/auth/types/auth.types';
import {
  AuthorizationFailure,
  createAuthorizationClient,
} from '@/features/authorization/services/authorization.service';

vi.mock('@/features/auth/services/auth.service', () => ({
  createStagingAuthClient: vi.fn(),
}));
vi.mock(
  '@/features/authorization/services/authorization.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/authorization/services/authorization.service')
    >()),
    createAuthorizationClient: vi.fn(),
  }),
);
beforeAll(async () => {
  // The route is lazy in the application; await its module load outside waitFor.
  await import('@/routes/AuthenticationGate');
});
afterEach(() => vi.unstubAllEnvs());
beforeEach(() => {
  vi.mocked(createAuthorizationClient).mockResolvedValue({
    verify: async () => {
      throw new AuthorizationFailure('denied');
    },
    subscribeTokenChanges: () => vi.fn(),
  });
});

const staging = () => {
  vi.stubEnv('VITE_PREVIEW_MODE', 'staging');
  vi.stubEnv('VITE_FIREBASE_APP_CHECK_ENABLED', 'false');
  vi.stubEnv('VITE_FIREBASE_APP_CHECK_DEBUG', 'false');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'trennex-staging-ebbeb');
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'AI' + 'za' + 'x'.repeat(25));
  vi.stubEnv(
    'VITE_FIREBASE_AUTH_DOMAIN',
    'trennex-staging-ebbeb.firebaseapp.com',
  );
  vi.stubEnv('VITE_FIREBASE_APP_ID', '1:123456:web:abcdef1234');
  vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '123456');
};

describe('application environment routing', () => {
  it.each(['/products/prd_abc', '/orders', '/orders/ord_1'])(
    'denies direct management URL %s without a trusted grant',
    async (path) => {
      staging();
      const client: AuthClient = {
        subscribe: (listener) => {
          listener({ uid: 'test-user', email: null });
          return vi.fn();
        },
        signIn: vi.fn(),
        sendReset: vi.fn(),
        signOut: vi.fn(async () => undefined),
      };
      vi.mocked(createStagingAuthClient).mockResolvedValue(client);
      render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>,
      );
      expect(
        await screen.findByRole(
          'heading',
          { name: 'Administrator access is unavailable.' },
          { timeout: 3000 },
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Edit product metadata'),
      ).not.toBeInTheDocument();
    },
  );
  it('blocks all management and showcase paths in staging, even with a signed-in identity', async () => {
    staging();
    const client: AuthClient = {
      subscribe: (listener) => {
        listener({ uid: 'test-user', email: null });
        return vi.fn();
      },
      signIn: vi.fn(),
      sendReset: vi.fn(),
      signOut: vi.fn(async () => undefined),
    };
    vi.mocked(createStagingAuthClient).mockResolvedValue(client);
    render(
      <MemoryRouter initialEntries={['/components']}>
        <App />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Administrator access is unavailable.' },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/made for clear decisions/i),
    ).not.toBeInTheDocument();
  });

  it('rejects production configuration before any Auth client is requested', () => {
    staging();
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'trennex-ebbeb');
    vi.mocked(createStagingAuthClient).mockClear();
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Configuration unavailable.',
    );
    expect(createStagingAuthClient).not.toHaveBeenCalled();
  });

  it('keeps local preview disconnected', async () => {
    vi.stubEnv('VITE_PREVIEW_MODE', 'local');
    vi.mocked(createStagingAuthClient).mockClear();
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: /good work starts/i }),
      ).toBeInTheDocument(),
    );
    expect(createStagingAuthClient).not.toHaveBeenCalled();
  });
});
