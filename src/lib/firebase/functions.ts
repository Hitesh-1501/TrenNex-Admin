import type { Functions } from 'firebase/functions';
import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';
import { resolveEnvironment } from '@/config/environment';

export type FunctionsModule = typeof import('firebase/functions');
export type StagingFunctions = { functions: Functions; sdk: FunctionsModule };
let pendingFunctions: Promise<StagingFunctions> | null = null;

/** Local preview returns before loading the Functions SDK. */
export async function getStagingFirebaseFunctions(
  raw: Record<string, unknown>,
): Promise<StagingFunctions> {
  const environment = resolveEnvironment(raw);
  await initializeStagingAppCheck(raw);
  const app = await getStagingFirebaseApp(raw);
  if (!app) throw new Error('Functions are unavailable in local preview.');
  if (!pendingFunctions) {
    pendingFunctions = (async () => {
      const sdk = await import('firebase/functions');
      const functions = sdk.getFunctions(app, 'asia-south1');
      if (environment.mode === 'demo-emulator')
        sdk.connectFunctionsEmulator(functions, '127.0.0.1', 5001);
      return { functions, sdk };
    })().catch((error: unknown) => {
      pendingFunctions = null;
      throw error;
    });
  }
  return pendingFunctions;
}
