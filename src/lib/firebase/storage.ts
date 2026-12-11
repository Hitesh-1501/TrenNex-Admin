import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';
import { STAGING_PROJECT_ID } from '@/config/environment';

const STAGING_STORAGE_BUCKET = `gs://${STAGING_PROJECT_ID}.firebasestorage.app`;

/** Staging Storage SDK is initialized only after App Check and validated app setup. */
export async function getStagingStorage() {
  await initializeStagingAppCheck(import.meta.env);
  const app = await getStagingFirebaseApp(import.meta.env);
  if (!app) throw new Error('Media upload is unavailable in local preview.');
  const sdk = await import('firebase/storage');
  return { sdk, storage: sdk.getStorage(app, STAGING_STORAGE_BUCKET) };
}
