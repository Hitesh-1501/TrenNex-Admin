import { describe, expect, it } from 'vitest';
import { resolveEnvironment } from '@/config/environment';
import { resolveAppCheckConfig } from '@/lib/firebase/app-check';

const demo = {
  DEV: true,
  VITE_PREVIEW_MODE: 'emulator',
  VITE_FIREBASE_PROJECT_ID: 'demo-trennex',
  VITE_FIREBASE_APP_CHECK_ENABLED: 'false',
  VITE_FIREBASE_APP_CHECK_DEBUG: 'false',
};

describe('normal application demo emulator isolation', () => {
  it('requires the explicit development project before Firebase is initialized', () => {
    expect(resolveEnvironment(demo).mode).toBe('demo-emulator');
    for (const change of [
      { DEV: false },
      { VITE_FIREBASE_PROJECT_ID: 'trennex-staging-ebbeb' },
      { VITE_FIREBASE_PROJECT_ID: 'trennex-ebbeb' },
      { VITE_FIREBASE_PROJECT_ID: '' },
    ])
      expect(() => resolveEnvironment({ ...demo, ...change })).toThrow();
  });

  it('rejects App Check debug and live App Check in the demo mode', () => {
    const context = { isDev: true, origin: 'http://127.0.0.1:5173' };
    expect(resolveAppCheckConfig(demo, context).enabled).toBe(false);
    for (const change of [
      { VITE_FIREBASE_APP_CHECK_ENABLED: 'true' },
      { VITE_FIREBASE_APP_CHECK_DEBUG: 'true' },
      { VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN: 'anything' },
      { VITE_FIREBASE_APP_CHECK_ENABLED: 'invalid' },
    ])
      expect(() =>
        resolveAppCheckConfig({ ...demo, ...change }, context),
      ).toThrow();
  });
});
