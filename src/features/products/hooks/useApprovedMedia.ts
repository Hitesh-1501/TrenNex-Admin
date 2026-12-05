import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuthorization } from '@/features/authorization';
import { catalogKey, CatalogFailure } from '@/lib/catalog/catalog';
import { listProducts } from '../services/products.service';
import { listVariants } from '../variants/services/variants.service';
import { useProductSession } from './useProducts';

export function useApprovedMedia(search: string, productId: string | null) {
  const session = useProductSession();
  const { failClosed } = useAuthorization();
  const products = useInfiniteQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'approved-media',
          search,
        ])
      : ['adminCatalog', 'inactive', 'approved-media'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listProducts(
        {
          limit: 25,
          order: search ? 'nameAsc' : 'updatedDesc',
          ...(search ? { searchPrefix: search } : {}),
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  const variants = useQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'approved-media-variants',
          productId,
        ])
      : ['adminCatalog', 'inactive', 'approved-media-variants'],
    enabled: Boolean(session && productId),
    queryFn: ({ signal }) =>
      listVariants({ productId: productId!, limit: 50 }, signal),
    retry: false,
    refetchOnMount: false,
  });
  useEffect(() => {
    for (const error of [products.error, variants.error]) {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      ) {
        failClosed(error.kind);
      }
    }
  }, [products.error, variants.error, failClosed]);
  return { products, variants };
}
