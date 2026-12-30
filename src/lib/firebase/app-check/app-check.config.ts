import {
  resolveEnvironment,
  STAGING_PROJECT_ID,
  FRESH_C7_PROJECT_ID,
} from '@/config/environment';
import type { AppCheckConfig } from './app-check.types';

export const STAGING_WEB_APP_ID = '1:1022979690987:web:75d0db08dca9e46ebd49ae';

export class AppCheckSetupError extends Error {
  constructor() {
    super(
      'Staging App Check setup is invalid. Review the Web app configuration.',
    );
  }
}

const text = (raw: Record<string, unknown>, key: string) =>
  typeof raw[key] === 'string' ? raw[key].trim() : '';

function flag(raw: Record<string, unknown>, key: string): boolean {
  if (!(key in raw)) return false;
  if (typeof raw[key] !== 'string') throw new AppCheckSetupError();
  const value = text(raw, key);
  if (value === 'false') return false;
  if (value === 'true') return true;
  throw new AppCheckSetupError();
}

/** Pure public configuration check; local preview never initializes Firebase. */
export function resolveAppCheckConfig(
  raw: Record<string, unknown>,
  context: { isDev: boolean; origin: string },
): AppCheckConfig {
  const environment = resolveEnvironment(raw);
  if (environment.mode === 'local-preview')
    return {
      enabled: false,
      provider: 'recaptcha-enterprise',
      siteKey: '',
      debug: false,
    };

  if (environment.mode === 'demo-emulator') {
    if (
      flag(raw, 'VITE_FIREBASE_APP_CHECK_ENABLED') ||
      flag(raw, 'VITE_FIREBASE_APP_CHECK_DEBUG') ||
      'VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN' in raw
    )
      throw new AppCheckSetupError();
    return {
      enabled: false,
      provider: 'recaptcha-enterprise',
      siteKey: '',
      debug: false,
    };
  }

  if ('VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN' in raw)
    throw new AppCheckSetupError();
  const enabled = flag(raw, 'VITE_FIREBASE_APP_CHECK_ENABLED');
  const debug = flag(raw, 'VITE_FIREBASE_APP_CHECK_DEBUG');
  const provider =
    text(raw, 'VITE_FIREBASE_APP_CHECK_PROVIDER') || 'recaptcha-enterprise';
  const siteKey = text(raw, 'VITE_FIREBASE_APP_CHECK_SITE_KEY');
  if (provider !== 'recaptcha-enterprise' || (debug && !enabled))
    throw new AppCheckSetupError();
  if (
    enabled &&
    ((environment.firebase.projectId !== STAGING_PROJECT_ID &&
      environment.firebase.projectId !== FRESH_C7_PROJECT_ID) ||
      (environment.mode === 'staging-foundation' &&
        environment.firebase.appId !== STAGING_WEB_APP_ID) ||
      !/^[A-Za-z0-9_-]{20,256}$/.test(siteKey))
  )
    throw new AppCheckSetupError();
  if (debug && (!context.isDev || !isLoopbackOrigin(context.origin)))
    throw new AppCheckSetupError();
  return { enabled, provider, siteKey: enabled ? siteKey : '', debug };
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    );
  } catch {
    return false;
  }
}
