import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogKey } from '@/lib/catalog/catalog';
import {
  listBrands,
  saveBrand,
  setBrandActive,
  type BrandFilters,
} from '../services/brands.service';

export function useBrands(filters: BrandFilters) {
  const { session: identity } = useAuth();
  const { state, failClosed } = useAuthorization();
  const client = useQueryClient();
  const session =
    state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('catalog')
      ? state.session
      : null;
  const key = session
    ? catalogKey(session, STAGING_PROJECT_ID, 'brands', [
        filters.active ?? 'all',
        filters.cursor ?? 'first',
      ])
    : ['adminCatalog', 'inactive', 'brands'];
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(session),
    queryFn: ({ signal }) => listBrands({ ...filters, limit: 25 }, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  const onError = (error: unknown) => {
    if (
      error instanceof CatalogFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  };
  useEffect(() => {
    if (
      query.error instanceof CatalogFailure &&
      (query.error.kind === 'denied' || query.error.kind === 'expired')
    )
      failClosed(query.error.kind);
  }, [query.error, failClosed]);
  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['adminCatalog'] }),
      client.invalidateQueries({ queryKey: ['adminDashboard'] }),
    ]);
  };
  const save = useMutation({
    mutationFn: saveBrand,
    onSuccess: invalidate,
    onError,
  });
  const active = useMutation({
    mutationFn: setBrandActive,
    onSuccess: invalidate,
    onError,
  });
  return {
    query,
    save,
    active,
    session,
    refresh: () => query.refetch({ cancelRefetch: false }),
  };
}
