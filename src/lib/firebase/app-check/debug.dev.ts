/** Imported only from the Vite development branch before App Check SDK loading. */
export function enableLocalAppCheckDebug(): void {
  (
    self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }
  ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}
