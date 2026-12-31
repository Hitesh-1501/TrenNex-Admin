import type { Auth } from 'firebase/auth';
import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';
import { resolveEnvironment } from '@/config/environment';

export type FirebaseAuthModule = typeof import('firebase/auth');
export type StagingAuth = { auth: Auth; sdk: FirebaseAuthModule };
let pendingAuth: Promise<StagingAuth> | null = null;

/** Validate staging identity before loading or initializing the Auth SDK. */
export async function getStagingFirebaseAuth(
  raw: Record<string, unknown>,
): Promise<StagingAuth> {
  const environment = resolveEnvironment(raw);
  await initializeStagingAppCheck(raw);
  const app = await getStagingFirebaseApp(raw);
  if (!app) throw new Error('Authentication is unavailable in local preview.');
  if (!pendingAuth) {
    pendingAuth = (async () => {
      const sdk = await import('firebase/auth');
      const auth = sdk.initializeAuth(app, {
        persistence: sdk.browserSessionPersistence,
        popupRedirectResolver: undefined,
      });
      if (environment.mode === 'demo-emulator')
        sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
          disableWarnings: true,
        });
      return { auth, sdk };
    })().catch((error: unknown) => {
      pendingAuth = null;
      throw error;
    });
  }
  return pendingAuth;
}
