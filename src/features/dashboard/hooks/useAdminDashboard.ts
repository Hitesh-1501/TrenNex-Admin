import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { fetchAdminDashboard } from '../services/dashboard.service';
import {
  DashboardFailure,
  type DashboardOptions,
} from '../types/dashboard.types';
import { dashboardIdentity, permittedSections } from '../utils/dashboard';

export function useAdminDashboard(options: DashboardOptions) {
  const { session: identity } = useAuth();
  const { state, failClosed } = useAuthorization();
  const session =
    state.status === 'authorized' && identity.user?.uid === state.session.uid
      ? state.session
      : null;
  const hasMetrics = session ? permittedSections(session).length > 0 : false;
  const query = useQuery({
    queryKey: session
      ? dashboardIdentity(session, STAGING_PROJECT_ID, options)
      : ['adminDashboard', 'inactive'],
    enabled: Boolean(session && hasMetrics),
    queryFn: ({ signal }) => {
      if (!session) throw new DashboardFailure('expired');
      return fetchAdminDashboard(session, options, signal);
    },
    retry: (failures, error) =>
      error instanceof DashboardFailure &&
      error.kind === 'unavailable' &&
      failures < 2,
    retryDelay: 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchInterval: false,
    staleTime: 60_000,
  });
  useEffect(() => {
    if (
      query.error instanceof DashboardFailure &&
      (query.error.kind === 'denied' || query.error.kind === 'expired')
    )
      failClosed(query.error.kind);
  }, [query.error, failClosed]);
  return {
    ...query,
    session,
    hasMetrics,
    refresh: () => query.refetch({ cancelRefetch: false }),
  };
}
