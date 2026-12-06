import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/features/auth';
import { AuthorizationContext } from './AuthorizationContext';
import {
  createAuthorizationClient,
  AuthorizationFailure,
} from '../services/authorization.service';
import type {
  AuthorizationClient,
  AuthorizationState,
} from '../types/authorization.types';

const defaultCreateClient = () => createAuthorizationClient(import.meta.env);

export function AuthorizationProvider({
  children,
  createClient = defaultCreateClient,
}: {
  children: ReactNode;
  createClient?: () => Promise<AuthorizationClient>;
}) {
  const { session: identity } = useAuth();
  const uid = identity.user?.uid ?? null;
  const [state, setState] = useState<AuthorizationState>({
    status: 'signed-out',
    session: null,
  });
  const [retryNonce, setRetryNonce] = useState(0);
  const uidRef = useRef<string | null>(null);
  const generation = useRef(0);
  const clientRef = useRef<AuthorizationClient | null>(null);
  const pendingRef = useRef<Promise<void> | null>(null);
  const queuedRef = useRef(false);
  const lastVerifiedRef = useRef(0);
  const verifyRef = useRef<(queueIfPending?: boolean) => Promise<void>>(() =>
    Promise.resolve(),
  );

  const verify = useCallback((queueIfPending = false): Promise<void> => {
    const currentUid = uidRef.current;
    const client = clientRef.current;
    if (!currentUid || !client) return Promise.resolve();
    if (pendingRef.current) {
      if (queueIfPending) queuedRef.current = true;
      return pendingRef.current;
    }
    const requestGeneration = ++generation.current;
    setState((current) =>
      current.status === 'authorized' && current.session.uid === currentUid
        ? current
        : { status: 'verifying', session: null },
    );
    const operation = client
      .verify(currentUid)
      .then((session) => {
        if (
          generation.current !== requestGeneration ||
          uidRef.current !== currentUid ||
          queuedRef.current
        )
          return;
        if (session.uid !== currentUid) {
          lastVerifiedRef.current = 0;
          setState({ status: 'denied', session: null });
          return;
        }
        lastVerifiedRef.current = Date.now();
        setState({ status: 'authorized', session });
      })
      .catch((error: unknown) => {
        if (
          generation.current !== requestGeneration ||
          uidRef.current !== currentUid ||
          queuedRef.current
        )
          return;
        lastVerifiedRef.current = 0;
        const status =
          error instanceof AuthorizationFailure ? error.kind : 'unavailable';
        setState({ status, session: null });
      })
      .finally(() => {
        if (pendingRef.current === operation) pendingRef.current = null;
        if (queuedRef.current && uidRef.current === currentUid) {
          queuedRef.current = false;
          void verifyRef.current();
        }
      });
    pendingRef.current = operation;
    return operation;
  }, []);
  useEffect(() => {
    verifyRef.current = verify;
  }, [verify]);

  useEffect(() => {
    uidRef.current = uid;
    generation.current += 1;
    clientRef.current = null;
    pendingRef.current = null;
    queuedRef.current = false;
    lastVerifiedRef.current = 0;
    let active = true;
    if (!uid) {
      queueMicrotask(() => {
        if (active) setState({ status: 'signed-out', session: null });
      });
      return () => {
        active = false;
      };
    }
    let unsubscribe: (() => void) | undefined;
    queueMicrotask(() => {
      if (active) setState({ status: 'verifying', session: null });
    });
    createClient()
      .then((client) => {
        if (!active || uidRef.current !== uid) return;
        clientRef.current = client;
        unsubscribe = client.subscribeTokenChanges(uid, () => {
          void verify(true);
        });
        void verify();
      })
      .catch(() => {
        if (active && uidRef.current === uid)
          setState({ status: 'unavailable', session: null });
      });
    return () => {
      active = false;
      generation.current += 1;
      unsubscribe?.();
      clientRef.current = null;
      pendingRef.current = null;
      queuedRef.current = false;
      lastVerifiedRef.current = 0;
    };
  }, [uid, createClient, retryNonce, verify]);

  useEffect(() => {
    if (!uid) return;
    const timer = window.setInterval(() => {
      if (
        lastVerifiedRef.current &&
        Date.now() - lastVerifiedRef.current >= 45000
      )
        void verify();
    }, 5000);
    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        lastVerifiedRef.current &&
        Date.now() - lastVerifiedRef.current >= 15000
      )
        void verify();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [uid, verify]);

  const retry = useCallback(() => {
    if (clientRef.current) void verify();
    else setRetryNonce((value) => value + 1);
  }, [verify]);

  const failClosed = useCallback((kind: 'denied' | 'expired') => {
    generation.current += 1;
    queuedRef.current = false;
    lastVerifiedRef.current = 0;
    setState({ status: kind, session: null });
  }, []);

  return (
    <AuthorizationContext.Provider value={{ state, retry, failClosed }}>
      {children}
    </AuthorizationContext.Provider>
  );
}
