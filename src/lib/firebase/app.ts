import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import { resolveEnvironment } from '@/config/environment';

type FirebaseAppModule = Pick<
  typeof import('firebase/app'),
  'getApps' | 'initializeApp'
>;
let pendingInitialization: Promise<FirebaseApp> | null = null;

function sameConfig(
  existing: FirebaseOptions,
  expected: FirebaseOptions,
): boolean {
  return (
    existing.projectId === expected.projectId &&
    existing.apiKey === expected.apiKey &&
    existing.authDomain === expected.authDomain &&
    existing.appId === expected.appId &&
    existing.messagingSenderId === expected.messagingSenderId &&
    existing.storageBucket === expected.storageBucket
  );
}

/** Return a validated, named staging app; local preview loads no SDK. */
export async function getStagingFirebaseApp(
  raw: Record<string, unknown>,
  loadSdk: () => Promise<FirebaseAppModule> = () => import('firebase/app'),
): Promise<FirebaseApp | null> {
  const environment = resolveEnvironment(raw);
  if (environment.mode === 'local-preview') return null;
  const appName =
    environment.mode === 'demo-emulator'
      ? 'trennex-admin-demo'
      : environment.mode === 'c7-staging'
        ? 'trennex-admin-c7-staging'
        : 'trennex-admin-staging';

  if (!pendingInitialization) {
    pendingInitialization = (async () => {
      const sdk = await loadSdk();
      const existing = sdk.getApps().find((app) => app.name === appName);
      return existing ?? sdk.initializeApp(environment.firebase, appName);
    })();
  }

  try {
    const app = await pendingInitialization;
    if (!sameConfig(app.options, environment.firebase)) {
      throw new Error(
        'Existing Firebase app does not match approved staging configuration.',
      );
    }
    return app;
  } finally {
    pendingInitialization = null;
  }
}
