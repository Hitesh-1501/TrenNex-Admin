import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import { resolveEnvironment } from '@/config/environment';

const APP_NAME = 'trennex-admin-staging';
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
    existing.messagingSenderId === expected.messagingSenderId
  );
}

/** Prepared for C2.2. C2.1 never calls this from the application bootstrap. */
export async function getStagingFirebaseApp(
  raw: Record<string, unknown>,
  loadSdk: () => Promise<FirebaseAppModule> = () => import('firebase/app'),
): Promise<FirebaseApp | null> {
  const environment = resolveEnvironment(raw);
  if (environment.mode === 'local-preview') return null;

  if (!pendingInitialization) {
    pendingInitialization = (async () => {
      const sdk = await loadSdk();
      const existing = sdk.getApps().find((app) => app.name === APP_NAME);
      return existing ?? sdk.initializeApp(environment.firebase, APP_NAME);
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
