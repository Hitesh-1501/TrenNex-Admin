import type { Functions } from 'firebase/functions';
import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';

export type FunctionsModule = typeof import('firebase/functions');
export type StagingFunctions = { functions: Functions; sdk: FunctionsModule };
let pendingFunctions: Promise<StagingFunctions> | null = null;

/** Local preview returns before loading the Functions SDK. */
export async function getStagingFirebaseFunctions(
  raw: Record<string, unknown>,
): Promise<StagingFunctions> {
  await initializeStagingAppCheck(raw);
  const app = await getStagingFirebaseApp(raw);
  if (!app) throw new Error('Functions are unavailable in local preview.');
  if (!pendingFunctions) {
    pendingFunctions = (async () => {
      const sdk = await import('firebase/functions');
      return { functions: sdk.getFunctions(app, 'asia-south1'), sdk };
    })().catch((error: unknown) => {
      pendingFunctions = null;
      throw error;
    });
  }
  return pendingFunctions;
}
