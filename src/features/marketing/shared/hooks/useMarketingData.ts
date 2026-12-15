import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  getCampaign,
  getCoupon,
  getSection,
  listCampaigns,
  listCoupons,
  listHomeProducts,
  listSections,
  listTargets,
  type Entity,
  type ListFilters,
} from '../services/marketing.service';
import type { Target } from '../schemas/marketing.schema';
type ListResponse = Awaited<
  ReturnType<typeof listCampaigns | typeof listCoupons | typeof listSections>
>;
type DetailResponse = Awaited<
  ReturnType<typeof getCampaign | typeof getCoupon | typeof getSection>
>;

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
export function useMarketingList(entity: Entity, filters: ListFilters) {
  const session = useMarketingSession();
  const query = useQuery<ListResponse>({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          entity,
          'list',
          filters,
        ]
      : ['adminMarketing', 'inactive', entity],
    enabled: Boolean(session),
    queryFn: async ({ signal }): Promise<ListResponse> =>
      entity === 'campaign'
        ? listCampaigns(filters, signal)
        : entity === 'coupon'
          ? listCoupons(filters, signal)
          : listSections(filters, signal),
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return query;
}
export function useMarketingDetail(entity: Entity, id: string | null) {
  const session = useMarketingSession();
  const query = useQuery<DetailResponse>({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          entity,
          id,
        ]
      : ['adminMarketing', 'inactive', entity],
    enabled: Boolean(session && id),
    queryFn: async ({ signal }): Promise<DetailResponse> =>
      entity === 'campaign'
        ? getCampaign(id!, signal)
        : entity === 'coupon'
          ? getCoupon(id!, signal)
          : getSection(id!, signal),
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return query;
}
export function useMarketingTargets(
  type: Target['type'] | null,
  purpose: 'CAMPAIGN' | 'HOME' = 'CAMPAIGN',
) {
  const session = useMarketingSession();
  const query = useInfiniteQuery({
    queryKey: session
      ? [
          'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          'targets',
          type,
          purpose,
        ]
      : ['adminMarketing', 'inactive', 'targets'],
    enabled: Boolean(session && type),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      purpose === 'HOME'
        ? listHomeProducts(pageParam, signal)
        : listTargets(type!, pageParam, signal),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useFailure(query.error);
  return query;
}
