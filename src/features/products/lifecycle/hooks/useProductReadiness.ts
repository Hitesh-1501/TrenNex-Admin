import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuthorization, type AdminSession } from '@/features/authorization';
import { catalogKey, CatalogFailure } from '@/lib/catalog/catalog';
import { getProductReadiness } from '../../services/products.service';

export function useProductReadiness(
  productId: string,
  revision: number,
  status: string,
  session: AdminSession,
) {
  const { failClosed } = useAuthorization();
  const query = useQuery({
    queryKey: catalogKey(session, STAGING_PROJECT_ID, 'products', [
      'readiness',
      productId,
      revision,
    ]),
    enabled: status === 'DRAFT',
    queryFn: ({ signal }) => getProductReadiness(productId, signal),
    retry: false,
    refetchOnMount: false,
  });
  useEffect(() => {
    if (
      query.error instanceof CatalogFailure &&
      (query.error.kind === 'denied' || query.error.kind === 'expired')
    ) {
      failClosed(query.error.kind);
    }
  }, [query.error, failClosed]);
  return query;
}
