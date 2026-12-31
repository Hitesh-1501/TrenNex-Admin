import type { FirebaseApp } from 'firebase/app';
import { describe, expect, it, vi } from 'vitest';
import { environment, resolveEnvironment } from '@/config/environment';
import { getStagingFirebaseApp } from '@/lib/firebase/app';

const staging = {
  VITE_PREVIEW_MODE: 'staging',
  VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb',
  VITE_FIREBASE_API_KEY: 'AI' + 'za' + 'x'.repeat(25),
  VITE_FIREBASE_AUTH_DOMAIN: 'trennex-staging-ebbeb.firebaseapp.com',
  VITE_FIREBASE_APP_ID: '1:123456:web:abcdef1234',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
};

type AppSdk = Pick<typeof import('firebase/app'), 'getApps' | 'initializeApp'>;

function sdkFixture(existing: FirebaseApp[] = []) {
  const validated = resolveEnvironment(staging);
  if (validated.mode !== 'staging-foundation') {
    throw new Error('Test fixture requires staging configuration.');
  }
  const app = {
    name: 'trennex-admin-staging',
    options: validated.firebase,
  } as FirebaseApp;
  const getApps = vi.fn(() => existing);
  const initializeApp = vi.fn(() => app);
  const load = vi.fn(
    async () => ({ getApps, initializeApp }) as unknown as AppSdk,
  );
  return { app, getApps, initializeApp, load };
}

describe('Firebase Web configuration', () => {
  it('requires an exact fresh C7 project and cannot fall back to C6 or preview', () => {
    const fresh = {
      ...staging,
      MODE: 'c7-staging',
      VITE_PREVIEW_MODE: 'c7-staging',
      VITE_FIREBASE_PROJECT_ID: 'trennex-c7-staging',
      VITE_FIREBASE_AUTH_DOMAIN: 'trennex-c7-staging.firebaseapp.com',
    };
    const selected = resolveEnvironment(fresh);
    expect(selected.mode).toBe('c7-staging');
    if (selected.mode !== 'c7-staging') throw Error('Fresh mode missing');
    expect(selected.firebase.projectId).toBe('trennex-c7-staging');
    for (const invalid of [
      { ...fresh, VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb' },
      { ...fresh, VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' },
      {
        ...fresh,
        VITE_FIREBASE_AUTH_DOMAIN: 'trennex-staging-ebbeb.firebaseapp.com',
      },
      { ...fresh, VITE_PREVIEW_MODE: 'local' },
      { ...fresh, VITE_FIREBASE_API_KEY: '' },
    ])
      expect(() => resolveEnvironment(invalid)).toThrow();
  });
  it('accepts only an explicit development demo project for local emulator mode', () => {
    const demo = {
      DEV: true,
      VITE_PREVIEW_MODE: 'emulator',
      VITE_FIREBASE_PROJECT_ID: 'demo-trennex',
    };
    const environment = resolveEnvironment(demo);
    expect(environment.mode).toBe('demo-emulator');
    if (environment.mode !== 'demo-emulator')
      throw new Error('Missing demo mode');
    expect(environment.firebase.projectId).toBe('demo-trennex');
    expect(environment.firebase.apiKey).toBe('demo-local-only');
    for (const invalid of [
      { ...demo, DEV: false },
      { ...demo, VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb' },
      { ...demo, VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' },
      { ...demo, VITE_FIREBASE_PROJECT_ID: 'demo-trennex-other' },
    ])
      expect(() => resolveEnvironment(invalid)).toThrow();
  });
  it('defaults to a disconnected preview without a Firebase identity', () => {
    expect(resolveEnvironment({})).toEqual(environment);
    expect(resolveEnvironment({ VITE_PREVIEW_MODE: 'local' })).toEqual(
      environment,
    );
    expect(environment.firebaseEnabled).toBe(false);
    expect(environment.privilegedOperationsEnabled).toBe(false);
  });

  it('accepts a self-consistent staging Web app identity only', () => {
    expect(resolveEnvironment(staging)).toEqual({
      mode: 'staging-foundation',
      firebaseEnabled: true,
      privilegedOperationsEnabled: false,
      authenticated: false,
      firebase: {
        apiKey: staging.VITE_FIREBASE_API_KEY,
        authDomain: staging.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: staging.VITE_FIREBASE_PROJECT_ID,
        appId: staging.VITE_FIREBASE_APP_ID,
        messagingSenderId: staging.VITE_FIREBASE_MESSAGING_SENDER_ID,
      },
    });
  });

  it.each([
    ['missing project', { VITE_FIREBASE_PROJECT_ID: '' }],
    ['production project', { VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' }],
    [
      'wrong auth domain',
      { VITE_FIREBASE_AUTH_DOMAIN: 'trennex-ebbeb.firebaseapp.com' },
    ],
    ['missing API key', { VITE_FIREBASE_API_KEY: '' }],
    ['placeholder API key', { VITE_FIREBASE_API_KEY: '<web api key>' }],
    ['Android app ID', { VITE_FIREBASE_APP_ID: '1:123456:android:abcdef' }],
    ['mismatched sender', { VITE_FIREBASE_MESSAGING_SENDER_ID: '999999' }],
  ])('rejects %s', (_label, changes) => {
    expect(() => resolveEnvironment({ ...staging, ...changes })).toThrow(
      'Staging Firebase Web configuration is unavailable or invalid.',
    );
  });

  it('rejects an unknown mode', () => {
    expect(() =>
      resolveEnvironment({ VITE_PREVIEW_MODE: 'production' }),
    ).toThrow('Unsupported TrenNex Admin environment.');
  });
});

describe('Firebase initialization boundary', () => {
  it('does not even load the SDK in local preview mode', async () => {
    const sdk = sdkFixture();
    await expect(getStagingFirebaseApp({}, sdk.load)).resolves.toBeNull();
    expect(sdk.load).not.toHaveBeenCalled();
  });

  it('validates before loading the SDK', async () => {
    const sdk = sdkFixture();
    await expect(
      getStagingFirebaseApp(
        { ...staging, VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' },
        sdk.load,
      ),
    ).rejects.toThrow(
      'Staging Firebase Web configuration is unavailable or invalid.',
    );
    expect(sdk.load).not.toHaveBeenCalled();
  });

  it('initializes the named staging app once and reuses a matching app', async () => {
    const sdk = sdkFixture();
    await expect(getStagingFirebaseApp(staging, sdk.load)).resolves.toBe(
      sdk.app,
    );
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
    expect(sdk.initializeApp).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'trennex-staging-ebbeb' }),
      'trennex-admin-staging',
    );

    sdk.getApps.mockReturnValue([sdk.app]);
    await expect(getStagingFirebaseApp(staging, sdk.load)).resolves.toBe(
      sdk.app,
    );
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent initialization requests', async () => {
    const sdk = sdkFixture();
    const apps = await Promise.all([
      getStagingFirebaseApp(staging, sdk.load),
      getStagingFirebaseApp(staging, sdk.load),
    ]);
    expect(apps).toEqual([sdk.app, sdk.app]);
    expect(sdk.load).toHaveBeenCalledTimes(1);
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
  });

  it('rejects a conflicting existing app instead of reusing it', async () => {
    const sdk = sdkFixture();
    sdk.getApps.mockReturnValue([
      { ...sdk.app, options: { projectId: 'trennex-ebbeb' } } as FirebaseApp,
    ]);
    await expect(getStagingFirebaseApp(staging, sdk.load)).rejects.toThrow(
      'Existing Firebase app does not match approved staging configuration.',
    );
    expect(sdk.initializeApp).not.toHaveBeenCalled();
  });
});
