import type { FirebaseApp } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStagingFirebaseApp } from '@/lib/firebase/app';
import { initializeStagingAppCheck } from '@/lib/firebase/app-check';
import { createStagingAuthClient } from '@/features/auth/services/auth.service';

const staging = {
  VITE_PREVIEW_MODE: 'staging',
  VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb',
  VITE_FIREBASE_API_KEY: 'AIza' + 'x'.repeat(25),
  VITE_FIREBASE_AUTH_DOMAIN: 'trennex-staging-ebbeb.firebaseapp.com',
  VITE_FIREBASE_APP_ID: '1:123456:web:abcdef1234',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
};

vi.mock('@/lib/firebase/app', () => ({ getStagingFirebaseApp: vi.fn() }));
vi.mock('@/lib/firebase/app-check', () => ({
  initializeStagingAppCheck: vi.fn(async () => null),
}));
vi.mock('firebase/auth', () => ({
  browserSessionPersistence: { type: 'SESSION' },
  initializeAuth: vi.fn(() => ({ name: 'staging-auth' })),
  onAuthStateChanged: vi.fn((_auth, callback: (user: unknown) => void) => {
    callback({ uid: 'restored', email: 'staff@example.test' });
    return vi.fn();
  }),
  signInWithEmailAndPassword: vi.fn(async () => ({
    user: { uid: 'signed-in', email: 'staff@example.test' },
  })),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
}));

describe('Firebase Auth service initialization', () => {
  beforeEach(() => vi.clearAllMocks());

  it('never imports Auth when the app initializer returns local preview', async () => {
    vi.mocked(getStagingFirebaseApp).mockResolvedValueOnce(null);
    await expect(
      createStagingAuthClient({ VITE_PREVIEW_MODE: 'local' }),
    ).rejects.toThrow('Authentication is unavailable in local preview.');
    const sdk = await import('firebase/auth');
    expect(sdk.initializeAuth).not.toHaveBeenCalled();
    expect(initializeStagingAppCheck).toHaveBeenCalled();
  });

  it('uses session persistence and delegates only approved Auth operations', async () => {
    vi.mocked(getStagingFirebaseApp).mockResolvedValueOnce({
      name: 'trennex-admin-staging',
    } as FirebaseApp);
    const client = await createStagingAuthClient(staging);
    const sdk = await import('firebase/auth');
    expect(sdk.initializeAuth).toHaveBeenCalledWith(expect.anything(), {
      persistence: sdk.browserSessionPersistence,
      popupRedirectResolver: undefined,
    });
    const listener = vi.fn();
    const unsubscribe = client.subscribe(listener);
    expect(listener).toHaveBeenCalledWith({
      uid: 'restored',
      email: 'staff@example.test',
    });
    expect(typeof unsubscribe).toBe('function');
    await expect(
      client.signIn('staff@example.test', 'password'),
    ).resolves.toEqual({ uid: 'signed-in', email: 'staff@example.test' });
    await client.sendReset('staff@example.test');
    await client.signOut();
    expect(sdk.signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(sdk.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    expect(sdk.signOut).toHaveBeenCalledTimes(1);
  });
});
