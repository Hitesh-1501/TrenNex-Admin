import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStagingFirebaseApp } from '@/lib/firebase/app';
import {
  AppCheckSetupError,
  getAppCheckDiagnostic,
  initializeStagingAppCheck,
  probeAppCheckToken,
  resolveAppCheckConfig,
} from '@/lib/firebase/app-check';
import type { AppCheckSdk } from '@/lib/firebase/app-check/app-check.types';

vi.mock('@/lib/firebase/app', () => ({ getStagingFirebaseApp: vi.fn() }));

const staging = {
  VITE_PREVIEW_MODE: 'staging',
  VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb',
  VITE_FIREBASE_API_KEY: 'AI' + 'za' + 'x'.repeat(25),
  VITE_FIREBASE_AUTH_DOMAIN: 'trennex-staging-ebbeb.firebaseapp.com',
  VITE_FIREBASE_APP_ID: '1:1022979690987:web:75d0db08dca9e46ebd49ae',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '1022979690987',
  VITE_FIREBASE_APP_CHECK_ENABLED: 'true',
  VITE_FIREBASE_APP_CHECK_PROVIDER: 'recaptcha-enterprise',
  VITE_FIREBASE_APP_CHECK_SITE_KEY: 'public-test-site-key-1234567890',
  VITE_FIREBASE_APP_CHECK_DEBUG: 'false',
};
const dev = { isDev: true, origin: 'http://127.0.0.1:5173' };

function sdkFixture() {
  const instance = { type: 'app-check' };
  const initializeAppCheck = vi.fn(() => instance);
  const getToken = vi.fn(async () => ({
    token: 'private-test-value',
    expireTimeMillis: 1000,
  }));
  class ReCaptchaEnterpriseProvider {
    constructor(readonly siteKey: string) {}
  }
  const sdk = {
    initializeAppCheck,
    ReCaptchaEnterpriseProvider,
    getToken,
  } as unknown as AppCheckSdk;
  const load = vi.fn(async () => sdk);
  return { instance, initializeAppCheck, getToken, load };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStagingFirebaseApp).mockResolvedValue({
    name: 'test-app',
  } as FirebaseApp);
});
afterEach(() => {
  delete (self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean })
    .FIREBASE_APPCHECK_DEBUG_TOKEN;
  vi.unstubAllGlobals();
});

describe('App Check configuration and policy', () => {
  it('accepts the exact staging Web app and Enterprise provider', () => {
    expect(resolveAppCheckConfig(staging, dev)).toEqual({
      enabled: true,
      provider: 'recaptcha-enterprise',
      siteKey: staging.VITE_FIREBASE_APP_CHECK_SITE_KEY,
      debug: false,
    });
  });

  it('keeps local preview disconnected even if staging flags are present', async () => {
    const load = sdkFixture().load;
    expect(
      resolveAppCheckConfig(
        {
          VITE_PREVIEW_MODE: 'local',
          ...{
            VITE_FIREBASE_APP_CHECK_ENABLED: 'true',
            VITE_FIREBASE_APP_CHECK_DEBUG: 'true',
          },
        },
        dev,
      ).enabled,
    ).toBe(false);
    await expect(
      initializeStagingAppCheck({ VITE_PREVIEW_MODE: 'local' }, load),
    ).resolves.toBeNull();
    expect(getStagingFirebaseApp).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
    expect(getAppCheckDiagnostic()).toBe('disabled');
  });

  it('keeps explicitly disabled staging separate from token verification', async () => {
    const load = sdkFixture().load;
    await expect(
      initializeStagingAppCheck(
        { ...staging, VITE_FIREBASE_APP_CHECK_ENABLED: 'false' },
        load,
      ),
    ).resolves.toBeNull();
    expect(getAppCheckDiagnostic()).toBe('disabled');
    expect(load).not.toHaveBeenCalled();
  });

  it.each([
    { VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' },
    { VITE_FIREBASE_APP_ID: '1:1022979690987:web:wrongappid' },
    { VITE_FIREBASE_APP_CHECK_SITE_KEY: '' },
    { VITE_FIREBASE_APP_CHECK_SITE_KEY: '<placeholder>' },
    { VITE_FIREBASE_APP_CHECK_PROVIDER: 'recaptcha-v3' },
    { VITE_FIREBASE_APP_CHECK_ENABLED: 'TRUE' },
    { VITE_FIREBASE_APP_CHECK_ENABLED: '' },
    { VITE_FIREBASE_APP_CHECK_DEBUG: 'debug-secret' },
    { VITE_FIREBASE_APP_CHECK_ENABLED: 1 },
    { VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN: 'forbidden' },
  ])('rejects invalid or unsafe staging configuration %#', (change) => {
    expect(() =>
      resolveAppCheckConfig({ ...staging, ...change }, dev),
    ).toThrow();
  });

  it('rejects debug outside loopback or deployable builds without fallback', () => {
    const debug = { ...staging, VITE_FIREBASE_APP_CHECK_DEBUG: 'true' };
    expect(() =>
      resolveAppCheckConfig(debug, {
        isDev: true,
        origin: 'https://admin.example.test',
      }),
    ).toThrow(AppCheckSetupError);
    expect(() =>
      resolveAppCheckConfig(debug, { isDev: false, origin: dev.origin }),
    ).toThrow(AppCheckSetupError);
    expect(() =>
      resolveAppCheckConfig(
        { ...debug, VITE_FIREBASE_APP_CHECK_ENABLED: 'false' },
        dev,
      ),
    ).toThrow(AppCheckSetupError);
  });
});

describe('App Check runtime', () => {
  it('initializes once for repeated and concurrent callers with automatic refresh', async () => {
    const app = { name: 'new-app' } as FirebaseApp;
    vi.mocked(getStagingFirebaseApp).mockResolvedValue(app);
    const sdk = sdkFixture();
    const [first, second] = await Promise.all([
      initializeStagingAppCheck(staging, sdk.load),
      initializeStagingAppCheck(staging, sdk.load),
    ]);
    expect(first).toBe(sdk.instance);
    expect(second).toBe(sdk.instance);
    expect(await initializeStagingAppCheck(staging, sdk.load)).toBe(
      sdk.instance,
    );
    expect(sdk.load).toHaveBeenCalledTimes(1);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
    expect(sdk.initializeAppCheck).toHaveBeenCalledWith(app, {
      provider: expect.objectContaining({
        siteKey: staging.VITE_FIREBASE_APP_CHECK_SITE_KEY,
      }),
      isTokenAutoRefreshEnabled: true,
    });
    expect(getAppCheckDiagnostic()).toBe('initialized');
    expect(sdk.getToken).not.toHaveBeenCalled();
  });

  it('refuses changed configuration for an already initialized app', async () => {
    const sdk = sdkFixture();
    vi.mocked(getStagingFirebaseApp).mockResolvedValue({
      name: 'conflict',
    } as FirebaseApp);
    await initializeStagingAppCheck(staging, sdk.load);
    await expect(
      initializeStagingAppCheck(
        {
          ...staging,
          VITE_FIREBASE_APP_CHECK_SITE_KEY: 'another-public-site-key-123456',
        },
        sdk.load,
      ),
    ).rejects.toThrow(AppCheckSetupError);
  });

  it('reports token failure without exposing a token or changing authorization', async () => {
    const sdk = sdkFixture();
    vi.mocked(getStagingFirebaseApp).mockResolvedValue({
      name: 'probe',
    } as FirebaseApp);
    await initializeStagingAppCheck(staging, sdk.load);
    sdk.getToken.mockRejectedValueOnce(new Error('private token detail'));
    await expect(probeAppCheckToken()).resolves.toBe('token-unavailable');
    sdk.getToken.mockResolvedValueOnce({
      token: 'private-test-value',
      expireTimeMillis: 1000,
    });
    await expect(probeAppCheckToken()).resolves.toBe('token-available');
  });

  it('permits SDK-generated debug tokens only on opted-in loopback development', async () => {
    vi.stubGlobal('location', new URL('http://127.0.0.1:5173'));
    const sdk = sdkFixture();
    vi.mocked(getStagingFirebaseApp).mockResolvedValue({
      name: 'debug',
    } as FirebaseApp);
    await initializeStagingAppCheck(
      { ...staging, VITE_FIREBASE_APP_CHECK_DEBUG: 'true' },
      sdk.load,
    );
    expect(
      (self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean })
        .FIREBASE_APPCHECK_DEBUG_TOKEN,
    ).toBe(true);
    expect(sdk.initializeAppCheck).toHaveBeenCalledTimes(1);
  });

  it('does not block monitoring-mode Auth after a transient initializer failure', async () => {
    const sdk = sdkFixture();
    vi.mocked(getStagingFirebaseApp).mockResolvedValue({
      name: 'failure',
    } as FirebaseApp);
    sdk.load.mockRejectedValueOnce(new Error('private network detail'));
    await expect(
      initializeStagingAppCheck(staging, sdk.load),
    ).resolves.toBeNull();
    expect(getAppCheckDiagnostic()).toBe('token-unavailable');
  });
});
