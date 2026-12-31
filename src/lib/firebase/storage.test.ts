import { describe, expect, it, vi } from 'vitest';
import { getStagingStorage } from './storage';

const mocks = vi.hoisted(() => ({
  app: { name: 'staging' },
  storage: { name: 'staging-storage' },
  getStorage: vi.fn(),
}));
vi.mock('./app-check', () => ({ initializeStagingAppCheck: vi.fn() }));
vi.mock('./app', () => ({
  getStagingFirebaseApp: vi.fn(async () => mocks.app),
}));
vi.mock('firebase/storage', () => ({ getStorage: mocks.getStorage }));
vi.mock('@/config/environment', () => ({
  resolveEnvironment: () => ({
    mode: 'staging-foundation',
    firebase: { projectId: 'trennex-staging-ebbeb' },
  }),
}));

describe('staging Storage initialization', () => {
  it('uses the exact staging bucket even though Web app config has no default bucket', async () => {
    mocks.getStorage.mockReturnValue(mocks.storage);
    expect((await getStagingStorage()).storage).toBe(mocks.storage);
    expect(mocks.getStorage).toHaveBeenCalledWith(
      mocks.app,
      'gs://trennex-staging-ebbeb.firebasestorage.app',
    );
  });
});
