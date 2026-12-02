import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AuthContext } from './AuthContext';
import { createStagingAuthClient } from '../services/auth.service';
import type { AuthClient, SessionState } from '../types/auth.types';
const defaultCreateClient = () => createStagingAuthClient(import.meta.env);

export function AuthProvider({
  children,
  createClient = defaultCreateClient,
}: {
  children: ReactNode;
  createClient?: () => Promise<AuthClient>;
}) {
  const [session, setSession] = useState<SessionState>({
    status: 'initializing',
    user: null,
  });
  const clientRef = useRef<AuthClient | null>(null);
  const generation = useRef(0);
  const acceptsUser = useRef(true);
  const mounted = useRef(true);
  const identityRef = useRef<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    createClient()
      .then((client) => {
        if (!active) return;
        clientRef.current = client;
        unsubscribe = client.subscribe((user) => {
          if (!active) return;
          if (user && !acceptsUser.current) return;
          if (user?.uid !== identityRef.current) generation.current += 1;
          identityRef.current = user?.uid ?? null;
          // No account-scoped data cache exists yet. Replacing the identity clears
          // the only account-specific application state in C2.2.
          setSession(
            user
              ? { status: 'authorization-pending', user }
              : { status: 'signed-out', user: null },
          );
        });
      })
      .catch(() => {
        if (active) setSession({ status: 'failure', user: null });
      });
    return () => {
      active = false;
      mounted.current = false;
      generation.current += 1;
      unsubscribe?.();
      clientRef.current = null;
      identityRef.current = null;
    };
  }, [createClient]);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = clientRef.current;
    if (!client) throw new Error('Authentication is unavailable.');
    const request = ++generation.current;
    acceptsUser.current = true;
    setSession({ status: 'authenticating', user: null });
    try {
      const user = await client.signIn(email, password);
      if (request !== generation.current || !mounted.current) {
        // An account change from the listener is authoritative. Only clear a
        // late sign-in if no newer identity is active (for example, logout).
        if (!identityRef.current) await client.signOut();
        return;
      }
      identityRef.current = user.uid;
      setSession({ status: 'authorization-pending', user });
    } catch (error) {
      if (request === generation.current && mounted.current) {
        acceptsUser.current = false;
        setSession({ status: 'signed-out', user: null });
      }
      throw error;
    }
  }, []);

  const sendReset = useCallback(async (email: string) => {
    const client = clientRef.current;
    if (!client) throw new Error('Authentication is unavailable.');
    await client.sendReset(email);
  }, []);

  const signOut = useCallback(async () => {
    generation.current += 1;
    acceptsUser.current = false;
    identityRef.current = null;
    setSession({ status: 'signed-out', user: null });
    try {
      await clientRef.current?.signOut();
    } catch (error) {
      if (mounted.current) setSession({ status: 'failure', user: null });
      throw error;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ session, signIn, sendReset, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
