import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  getBanner,
  listBannerDestinations,
  listBanners,
  type BannerFilters,
} from '../services/banner.service';

export function useMarketingSession() {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('promotions')
    ? state.session
    : null;
}
function useFailure(error: unknown) {
  const { failClosed } = useAuthorization();
  useEffect(() => {
    if (
      error instanceof CatalogFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  }, [error, failClosed]);
}
export function useBanners(filters: BannerFilters) {
  const session = useMarketingSession();
  const query = useQuery({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          'banners',
          filters,
        ]
      : ['adminMarketing', 'inactive', 'banners'],
    enabled: Boolean(session),
    queryFn: ({ signal }) => listBanners({ ...filters, limit: 20 }, signal),
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return { session, query };
}
export function useBanner(bannerId: string | null) {
  const session = useMarketingSession();
  const query = useQuery({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          'banner',
          bannerId,
        ]
      : ['adminMarketing', 'inactive', 'banner'],
    enabled: Boolean(session && bannerId),
    queryFn: ({ signal }) => getBanner(bannerId!, signal),
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return { session, query };
}
export function useBannerDestinations(
  type: 'PRODUCT' | 'CATEGORY' | 'BRAND' | null,
) {
  const session = useMarketingSession();
  const query = useInfiniteQuery({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          'destinations',
          type,
        ]
      : ['adminMarketing', 'inactive', 'destinations'],
    enabled: Boolean(session && type),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listBannerDestinations(type!, pageParam, signal),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return query;
}
