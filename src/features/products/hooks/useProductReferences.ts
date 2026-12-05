import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuthorization } from '@/features/authorization';
import { catalogKey, CatalogFailure } from '@/lib/catalog/catalog';
import { getCatalogReferences } from '../services/products.service';
import { useProductSession } from './useProducts';

export function useProductReferences(
  categoryIds: string[],
  brandIds: string[],
) {
  const session = useProductSession();
  const { failClosed } = useAuthorization();
  const categories = [...new Set(categoryIds)].sort().slice(0, 25);
  const brands = [...new Set(brandIds)].sort().slice(0, 25);
  const query = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'references',
          categories,
          brands,
        ])
      : ['adminCatalog', 'inactive', 'references'],
    enabled: Boolean(session && categories.length + brands.length),
    queryFn: ({ signal }) => getCatalogReferences(categories, brands, signal),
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
