import type { FirebaseApp } from 'firebase/app';
import type { AppCheck } from 'firebase/app-check';
import { getStagingFirebaseApp } from '@/lib/firebase/app';
import { AppCheckSetupError, resolveAppCheckConfig } from './app-check.config';
import type {
  AppCheckDiagnosticState,
  AppCheckRuntimeEntry,
  AppCheckSdk,
} from './app-check.types';

type Registry = WeakMap<FirebaseApp, AppCheckRuntimeEntry>;
const globalStore = globalThis as typeof globalThis & {
  __trennexAdminAppCheck?: Registry;
};
const registry = (globalStore.__trennexAdminAppCheck ??= new WeakMap());
const observers = new Set<(state: AppCheckDiagnosticState) => void>();
let state: AppCheckDiagnosticState = 'disabled';
let active: { instance: AppCheck; sdk: AppCheckSdk } | null = null;

function report(next: AppCheckDiagnosticState): void {
  state = next;
  observers.forEach((listener) => listener(state));
}

export function getAppCheckDiagnostic(): AppCheckDiagnosticState {
  return state;
}
export function subscribeAppCheckDiagnostic(
  listener: (state: AppCheckDiagnosticState) => void,
): () => void {
  observers.add(listener);
  listener(state);
  return () => {
    observers.delete(listener);
  };
}

/** A deliberate development probe. It reports availability, never the token value. */
export async function probeAppCheckToken(): Promise<AppCheckDiagnosticState> {
  if (!import.meta.env.DEV || !active) return state;
  try {
    const token = await active.sdk.getToken(active.instance);
    report(token.token ? 'token-available' : 'token-unavailable');
  } catch {
    report('token-unavailable');
  }
  return state;
}

/** Called before any Auth or Functions SDK access. Monitoring errors do not grant access. */
export async function initializeStagingAppCheck(
  raw: Record<string, unknown>,
  loadSdk: () => Promise<AppCheckSdk> = () => import('firebase/app-check'),
): Promise<AppCheck | null> {
  const config = resolveAppCheckConfig(raw, {
    isDev: import.meta.env.DEV,
    origin: typeof location === 'undefined' ? '' : location.origin,
  });
  if (!config.enabled) {
    report('disabled');
    return null;
  }
  const app = await getStagingFirebaseApp(raw);
  if (!app) throw new AppCheckSetupError();
  const signature = `${config.provider}:${config.siteKey}:${config.debug}`;
  const existing = registry.get(app);
  if (existing) {
    if (existing.signature !== signature) throw new AppCheckSetupError();
    const instance = await existing.pending;
    if (existing.active) {
      active = existing.active;
      report('initialized');
    }
    return instance;
  }
  report('initializing');
  const entry: AppCheckRuntimeEntry = {
    signature,
    pending: Promise.resolve(null),
    active: null,
  };
  entry.pending = (async () => {
    try {
      if (import.meta.env.DEV && config.debug) {
        const { enableLocalAppCheckDebug } = await import('./debug.dev');
        enableLocalAppCheckDebug();
      }
      const sdk = await loadSdk();
      const instance = sdk.initializeAppCheck(app, {
        provider: new sdk.ReCaptchaEnterpriseProvider(config.siteKey),
        isTokenAutoRefreshEnabled: true,
      });
      active = { instance, sdk };
      entry.active = active;
      report('initialized');
      return instance;
    } catch {
      report('token-unavailable');
      registry.delete(app);
      return null;
    }
  })();
  registry.set(app, entry);
  return entry.pending;
}
