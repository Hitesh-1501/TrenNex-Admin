import type { FirebaseOptions } from 'firebase/app';

export const STAGING_PROJECT_ID = 'trennex-staging-ebbeb';
// Reviewed allowlist entry. Change this source and rerun CI if the provisional
// fresh project ID is unavailable; never accept an arbitrary env project.
export const FRESH_C7_PROJECT_ID = 'trennex-c7-staging';
export const DEMO_PROJECT_ID = 'demo-trennex';

export type PreviewEnvironment = Readonly<{
  mode: 'local-preview';
  firebaseEnabled: false;
  privilegedOperationsEnabled: false;
  authenticated: false;
}>;

export type StagingEnvironment = Readonly<{
  mode: 'staging-foundation' | 'c7-staging';
  firebaseEnabled: true;
  privilegedOperationsEnabled: false;
  authenticated: false;
  firebase: Readonly<
    Pick<
      FirebaseOptions,
      'apiKey' | 'authDomain' | 'projectId' | 'appId' | 'messagingSenderId'
    >
  >;
}>;

export type DemoEnvironment = Readonly<{
  mode: 'demo-emulator';
  firebaseEnabled: true;
  privilegedOperationsEnabled: false;
  authenticated: false;
  firebase: Readonly<FirebaseOptions>;
}>;

export type WebEnvironment =
  PreviewEnvironment | StagingEnvironment | DemoEnvironment;

const previewEnvironment: PreviewEnvironment = Object.freeze({
  mode: 'local-preview',
  firebaseEnabled: false,
  privilegedOperationsEnabled: false,
  authenticated: false,
});

function value(raw: Record<string, unknown>, key: string): string {
  return typeof raw[key] === 'string' ? raw[key].trim() : '';
}

/** Validates the public Web app identity before any Firebase SDK initialization. */
export function resolveEnvironment(
  raw: Record<string, unknown>,
): WebEnvironment {
  const mode = value(raw, 'VITE_PREVIEW_MODE') || 'local';
  if (raw.MODE === 'c7-staging' && mode !== 'c7-staging')
    throw new Error('Fresh C7 staging configuration is missing.');
  if (mode === 'local') return previewEnvironment;
  if (mode === 'emulator') {
    if (
      raw.DEV !== true ||
      value(raw, 'VITE_FIREBASE_PROJECT_ID') !== DEMO_PROJECT_ID
    )
      throw new Error('Demo emulator configuration is unavailable or invalid.');
    return Object.freeze({
      mode: 'demo-emulator',
      firebaseEnabled: true,
      privilegedOperationsEnabled: false,
      authenticated: false,
      firebase: Object.freeze({
        projectId: DEMO_PROJECT_ID,
        apiKey: 'demo-local-only',
        authDomain: `${DEMO_PROJECT_ID}.firebaseapp.com`,
        appId: '1:123456789:web:demo123456789',
        messagingSenderId: '123456789',
        storageBucket: `${DEMO_PROJECT_ID}.firebasestorage.app`,
      }),
    });
  }
  if (mode !== 'staging' && mode !== 'c7-staging')
    throw new Error('Unsupported TrenNex Admin environment.');

  const expectedProject =
    mode === 'c7-staging' ? FRESH_C7_PROJECT_ID : STAGING_PROJECT_ID;

  const projectId = value(raw, 'VITE_FIREBASE_PROJECT_ID');
  const apiKey = value(raw, 'VITE_FIREBASE_API_KEY');
  const authDomain = value(raw, 'VITE_FIREBASE_AUTH_DOMAIN');
  const appId = value(raw, 'VITE_FIREBASE_APP_ID');
  const messagingSenderId = value(raw, 'VITE_FIREBASE_MESSAGING_SENDER_ID');
  const appIdMatch = /^1:([0-9]+):web:[A-Za-z0-9]+$/.exec(appId);

  if (
    projectId !== expectedProject ||
    !/^AIza[0-9A-Za-z_-]{20,}$/.test(apiKey) ||
    authDomain !== `${expectedProject}.firebaseapp.com` ||
    !appIdMatch ||
    !/^[0-9]+$/.test(messagingSenderId) ||
    appIdMatch[1] !== messagingSenderId
  ) {
    throw new Error(
      'Staging Firebase Web configuration is unavailable or invalid.',
    );
  }

  return Object.freeze({
    mode: mode === 'c7-staging' ? 'c7-staging' : 'staging-foundation',
    firebaseEnabled: true,
    privilegedOperationsEnabled: false,
    authenticated: false,
    firebase: Object.freeze({
      apiKey,
      authDomain,
      projectId,
      appId,
      messagingSenderId,
    }),
  });
}

// C2.1 keeps the rendered application in its disconnected C1 preview. Future
// authentication work may call resolveEnvironment(import.meta.env) explicitly.
export const environment: PreviewEnvironment = previewEnvironment;

/** Project namespace for query keys, storage URLs and recovery journals. */
export const ACTIVE_PROJECT_ID = (() => {
  const selected = resolveEnvironment(import.meta.env);
  return selected.mode === 'local-preview'
    ? STAGING_PROJECT_ID
    : selected.firebase.projectId!;
})();
