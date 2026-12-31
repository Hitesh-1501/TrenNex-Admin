import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';

/** Staging-only, memory-only cache. Never persists privileged responses. */
export function DashboardQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 300_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  const current = identity.user?.uid ?? null;
  const fingerprint =
    state.status === 'authorized' && state.session.uid === current
      ? `${current}:${state.session.grantVersion}:${[...state.session.scopes].sort().join(',')}`
      : null;
  const previous = useRef<{ uid: string | null; fingerprint: string | null }>({
    uid: null,
    fingerprint: null,
  });

  useLayoutEffect(() => {
    const last = previous.current;
    if (
      last.uid !== current ||
      (fingerprint && last.fingerprint && fingerprint !== last.fingerprint) ||
      (state.status !== 'verifying' && !fingerprint)
    ) {
      void client.cancelQueries({ queryKey: ['adminDashboard'] });
      client.removeQueries({ queryKey: ['adminDashboard'] });
      void client.cancelQueries({ queryKey: ['adminCatalog'] });
      client.removeQueries({ queryKey: ['adminCatalog'] });
      void client.cancelQueries({ queryKey: ['adminMedia'] });
      client.removeQueries({ queryKey: ['adminMedia'] });
      void client.cancelQueries({ queryKey: ['adminInventory'] });
      client.removeQueries({ queryKey: ['adminInventory'] });
      void client.cancelQueries({ queryKey: ['adminMarketing'] });
      client.removeQueries({ queryKey: ['adminMarketing'] });
      void client.cancelQueries({ queryKey: ['adminOrders'] });
      client.removeQueries({ queryKey: ['adminOrders'] });
    }
    previous.current = {
      uid: current,
      fingerprint:
        fingerprint ?? (state.status === 'verifying' ? last.fingerprint : null),
    };
  }, [client, current, fingerprint, state.status]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
