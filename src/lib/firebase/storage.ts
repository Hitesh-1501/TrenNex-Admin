import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';
import { resolveEnvironment, STAGING_PROJECT_ID } from '@/config/environment';

const STAGING_STORAGE_BUCKET = `gs://${STAGING_PROJECT_ID}.firebasestorage.app`;

/** Staging Storage SDK is initialized only after App Check and validated app setup. */
export async function getStagingStorage() {
  const environment = resolveEnvironment(import.meta.env);
  await initializeStagingAppCheck(import.meta.env);
  const app = await getStagingFirebaseApp(import.meta.env);
  if (!app) throw new Error('Media upload is unavailable in local preview.');
  const sdk = await import('firebase/storage');
  const bucket =
    environment.mode === 'demo-emulator'
      ? `gs://${environment.firebase.storageBucket}`
      : STAGING_STORAGE_BUCKET;
  const storage = sdk.getStorage(app, bucket);
  if (environment.mode === 'demo-emulator')
    sdk.connectStorageEmulator(storage, '127.0.0.1', 9199);
  return { sdk, storage };
}
