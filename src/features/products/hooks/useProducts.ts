import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogKey } from '@/lib/catalog/catalog';
import {
  getProduct,
  listProducts,
  saveProduct,
  publishProduct,
  archiveProduct,
  type ProductFilters,
} from '../services/products.service';

export function useProductSession() {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('catalog')
    ? state.session
    : null;
}

function useFailClosed(error: unknown) {
  const { failClosed } = useAuthorization();
  useEffect(() => {
    if (
      error instanceof CatalogFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  }, [error, failClosed]);
}

export function useProducts(filters: ProductFilters) {
  const session = useProductSession();
  const query = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [filters])
      : ['adminCatalog', 'inactive', 'products'],
    enabled: Boolean(session),
    queryFn: ({ signal }) => listProducts({ ...filters, limit: 25 }, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return {
    session,
    query,
    refresh: () => query.refetch({ cancelRefetch: false }),
  };
}

export function useProduct(productId: string | null) {
  const session = useProductSession();
  const client = useQueryClient();
  const { failClosed } = useAuthorization();
  const query = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'detail',
          productId,
        ])
      : ['adminCatalog', 'inactive', 'product-detail'],
    enabled: Boolean(session && productId),
    queryFn: ({ signal }) => getProduct(productId!, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  const save = useMutation({
    mutationFn: saveProduct,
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
  });
  const transitionOptions = {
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
  const publish = useMutation({
    mutationFn: publishProduct,
    ...transitionOptions,
  });
  const archive = useMutation({
    mutationFn: archiveProduct,
    ...transitionOptions,
  });
  return {
    session,
    query,
    save,
    publish,
    archive,
    refresh: () => query.refetch({ cancelRefetch: false }),
  };
}
