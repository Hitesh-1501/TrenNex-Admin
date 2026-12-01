import type { User } from 'firebase/auth';
import { getStagingFirebaseAuth } from '@/lib/firebase/auth';
import type { AuthClient, SessionIdentity } from '../types/auth.types';

const identity = (user: User): SessionIdentity => ({
  uid: user.uid,
  email: user.email,
});
let pendingClient: Promise<AuthClient> | null = null;

/** Feature operations use the single validated infrastructure Auth instance. */
export async function createStagingAuthClient(
  raw: Record<string, unknown>,
): Promise<AuthClient> {
  const { auth, sdk } = await getStagingFirebaseAuth(raw);
  if (!pendingClient) {
    pendingClient = Promise.resolve({
      subscribe: (listener) =>
        sdk.onAuthStateChanged(auth, (user) =>
          listener(user ? identity(user) : null),
        ),
      signIn: async (email, password) =>
        identity(
          (await sdk.signInWithEmailAndPassword(auth, email, password)).user,
        ),
      sendReset: (email) => sdk.sendPasswordResetEmail(auth, email),
      signOut: () => sdk.signOut(auth),
    } satisfies AuthClient);
  }
  return pendingClient;
}
