import { getStagingFirebaseAuth } from '@/lib/firebase/auth';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';
import { adminSessionSchema } from '../schemas/adminSession.schema';
import type { AuthorizationClient } from '../types/authorization.types';

export type AuthorizationFailureKind = 'denied' | 'unavailable' | 'expired';

export class AuthorizationFailure extends Error {
  constructor(readonly kind: AuthorizationFailureKind) {
    super('Administrator authorization is unavailable.');
  }
}

function failure(error: unknown): AuthorizationFailure {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'functions/unauthenticated')
    return new AuthorizationFailure('expired');
  if (
    code === 'functions/permission-denied' ||
    code === 'functions/invalid-argument'
  )
    return new AuthorizationFailure('denied');
  return new AuthorizationFailure('unavailable');
}

/** The callable SDK attaches Firebase Auth; the browser supplies no identity or scopes. */
export async function createAuthorizationClient(
  raw: Record<string, unknown>,
): Promise<AuthorizationClient> {
  const [{ auth, sdk: authSdk }, { functions, sdk: functionsSdk }] =
    await Promise.all([
      getStagingFirebaseAuth(raw),
      getStagingFirebaseFunctions(raw),
    ]);
  const callable = functionsSdk.httpsCallable(functions, 'getAdminSession', {
    timeout: 10000,
  });
  return {
    verify: async (uid) => {
      let data: unknown;
      try {
        data = (await callable({})).data;
      } catch (error) {
        throw failure(error);
      }
      const parsed = adminSessionSchema.safeParse(data);
      if (!parsed.success || parsed.data.uid !== uid)
        throw new AuthorizationFailure('denied');
      return parsed.data;
    },
    subscribeTokenChanges: (uid, listener) => {
      let first = true;
      return authSdk.onIdTokenChanged(auth, (user) => {
        if (first) {
          first = false;
          return;
        }
        if (user?.uid === uid) listener();
      });
    },
  };
}
