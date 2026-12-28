import type { FirebaseApp } from 'firebase/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStagingFirebaseApp } from '@/lib/firebase/app';
import { initializeStagingAppCheck } from '@/lib/firebase/app-check';
import { getStagingFirebaseAuth } from '@/lib/firebase/auth';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';

const order: string[] = [];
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
  initializeStagingAppCheck: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  browserSessionPersistence: { type: 'SESSION' },
  initializeAuth: vi.fn(() => {
    order.push('auth');
    return {};
  }),
}));
vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(() => {
    order.push('functions');
    return {};
  }),
}));

beforeEach(() => {
  order.length = 0;
  vi.clearAllMocks();
  vi.mocked(initializeStagingAppCheck).mockImplementation(async () => {
    order.push('app-check');
    return null;
  });
  vi.mocked(getStagingFirebaseApp).mockImplementation(async () => {
    order.push('app');
    return { name: 'staging' } as FirebaseApp;
  });
});

describe('Firebase service ordering', () => {
  it('initializes App Check before Auth SDK access', async () => {
    await getStagingFirebaseAuth(staging);
    expect(order).toEqual(['app-check', 'app', 'auth']);
  });

  it('initializes App Check before Functions SDK access', async () => {
    await getStagingFirebaseFunctions(staging);
    expect(order).toEqual(['app-check', 'app', 'functions']);
  });
});
