import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuthorization } from '@/features/authorization';
import { catalogKey, CatalogFailure } from '@/lib/catalog/catalog';
import { useProductSession } from '../../hooks/useProducts';
import {
  getVariant,
  listVariants,
  saveVariant,
  setVariantActive,
} from '../services/variants.service';

export function useVariants(
  productId: string,
  active: 'all' | 'active' | 'inactive',
  cursor: string,
) {
  const session = useProductSession();
  const client = useQueryClient();
  const { failClosed } = useAuthorization();
  const query = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'variants',
          productId,
          active,
          cursor,
        ])
      : ['adminCatalog', 'inactive', 'variants'],
    enabled: Boolean(session && productId),
    queryFn: ({ signal }) =>
      listVariants(
        {
          productId,
          limit: 25,
          ...(active !== 'all' ? { active: active === 'active' } : {}),
          ...(cursor ? { cursor } : {}),
        },
        signal,
      ),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useEffect(() => {
    if (
      query.error instanceof CatalogFailure &&
      (query.error.kind === 'denied' || query.error.kind === 'expired')
    )
      failClosed(query.error.kind);
  }, [query.error, failClosed]);
  const mutationOptions = {
    onError: (error: unknown) => {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: session
            ? catalogKey(session, STAGING_PROJECT_ID, 'products', [])
            : ['adminCatalog'],
        }),
        client.invalidateQueries({ queryKey: ['adminDashboard'] }),
      ]);
    },
  };
  const save = useMutation({ mutationFn: saveVariant, ...mutationOptions });
  const activeMutation = useMutation({
    mutationFn: setVariantActive,
    ...mutationOptions,
  });
  return {
    session,
    query,
    save,
    activeMutation,
    refresh: () => query.refetch({ cancelRefetch: false }),
  };
}

export function useVariant(productId: string, variantId: string | null) {
  const session = useProductSession();
  const { failClosed } = useAuthorization();
  const query = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'variant',
          productId,
          variantId,
        ])
      : ['adminCatalog', 'inactive', 'variant'],
    enabled: Boolean(session && variantId),
    queryFn: ({ signal }) => getVariant(productId, variantId!, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useEffect(() => {
    if (
      query.error instanceof CatalogFailure &&
      (query.error.kind === 'denied' || query.error.kind === 'expired')
    )
      failClosed(query.error.kind);
  }, [query.error, failClosed]);
  return query;
}
