import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';

/** Staging Storage SDK is initialized only after App Check and validated app setup. */
export async function getStagingStorage() {
  await initializeStagingAppCheck(import.meta.env);
  const app = await getStagingFirebaseApp(import.meta.env);
  if (!app) throw new Error('Media upload is unavailable in local preview.');
  const sdk = await import('firebase/storage');
  return { sdk, storage: sdk.getStorage(app) };
}
