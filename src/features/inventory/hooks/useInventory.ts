import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  adjustStock,
  getInventory,
  listInventory,
  listMovements,
  type InventoryFilters,
  type StockAdjustment,
} from '../services/inventory.service';

export function useInventorySession() {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('inventory')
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
function key(
  session: NonNullable<ReturnType<typeof useInventorySession>>,
  ...parts: unknown[]
) {
  return [
    'adminInventory',
    STAGING_PROJECT_ID,
    catalogOwner(session),
    ...parts,
  ] as const;
}
export function useInventoryList(filters: Omit<InventoryFilters, 'cursor'>) {
  const session = useInventorySession();
  const query = useInfiniteQuery({
    queryKey: session
      ? key(session, 'list', filters)
      : ['adminInventory', 'inactive'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listInventory(
        { ...filters, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return { session, query };
}
export function useInventoryDetail(variantId: string | null) {
  const session = useInventorySession();
  const query = useQuery({
    queryKey:
      session && variantId
        ? key(session, 'detail', variantId)
        : ['adminInventory', 'inactive', 'detail'],
    enabled: Boolean(session && variantId),
    queryFn: ({ signal }) => getInventory(variantId!, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return query;
}
export function useMovements(variantId: string | null) {
  const session = useInventorySession();
  const query = useInfiniteQuery({
    queryKey:
      session && variantId
        ? key(session, 'movements', variantId)
        : ['adminInventory', 'inactive', 'movements'],
    enabled: Boolean(session && variantId),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listMovements(variantId!, pageParam, signal),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return query;
}
export function useStockAdjustment() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (request: StockAdjustment) => adjustStock(request),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['adminInventory'] });
      await client.invalidateQueries({ queryKey: ['adminCatalog'] });
      await client.invalidateQueries({ queryKey: ['adminDashboard'] });
    },
  });
  useFailClosed(mutation.error);
  return mutation;
}
