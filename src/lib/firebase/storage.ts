import { initializeStagingAppCheck } from './app-check';
import { getStagingFirebaseApp } from './app';
import { resolveEnvironment } from '@/config/environment';

/** Staging Storage SDK is initialized only after App Check and validated app setup. */
export async function getStagingStorage() {
  const environment = resolveEnvironment(import.meta.env);
  await initializeStagingAppCheck(import.meta.env);
  const app = await getStagingFirebaseApp(import.meta.env);
  if (!app) throw new Error('Media upload is unavailable in local preview.');
  if (environment.mode === 'local-preview')
    throw new Error('Media upload is unavailable in local preview.');
  const sdk = await import('firebase/storage');
  const bucket = `gs://${environment.firebase.projectId}.firebasestorage.app`;
  const storage = sdk.getStorage(app, bucket);
  if (environment.mode === 'demo-emulator')
    sdk.connectStorageEmulator(storage, '127.0.0.1', 9199);
  return { sdk, storage };
}
