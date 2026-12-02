import { useSyncExternalStore } from 'react';
import {
  getAppCheckDiagnostic,
  probeAppCheckToken,
  subscribeAppCheckDiagnostic,
} from '@/lib/firebase/app-check';

const labels = {
  disabled: 'Disabled',
  initializing: 'Initializing',
  initialized: 'Initialized',
  'token-available': 'Token available',
  'token-unavailable': 'Token unavailable',
} as const;

/** Development-only availability diagnostic. A token is never shown or logged here. */
export function AppCheckDiagnostic() {
  const state = useSyncExternalStore(
    subscribeAppCheckDiagnostic,
    getAppCheckDiagnostic,
  );
  if (!import.meta.env.DEV) return null;
  return (
    <aside className="app-check-diagnostic" aria-label="App Check diagnostics">
      <span role="status">App Check: {labels[state]}</span>
      {(state === 'initialized' || state === 'token-unavailable') && (
        <button
          type="button"
          onClick={() => {
            void probeAppCheckToken();
          }}
        >
          Check token availability
        </button>
      )}
    </aside>
  );
}
