import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  archiveMedia,
  listApprovedMedia,
  listApprovedBannerMedia,
  listMedia,
  listPendingMedia,
  type MediaFilters,
} from '../services/media.service';

export function useMediaSession(scope: 'media' | 'catalog' | 'promotions') {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes(scope)
    ? state.session
    : null;
}

function useMediaError(error: unknown) {
  const { failClosed } = useAuthorization();
  useEffect(() => {
    if (
      error instanceof CatalogFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  }, [error, failClosed]);
}

export function useMedia(filters: Omit<MediaFilters, 'cursor'>) {
  const session = useMediaSession('media');
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: session
      ? ['adminMedia', STAGING_PROJECT_ID, catalogOwner(session), filters]
      : ['adminMedia', 'inactive'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listMedia(
        { ...filters, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useMediaError(query.error);
  const archive = useMutation({
    mutationFn: ({
      assetId,
      revision,
      operationId,
    }: {
      assetId: string;
      revision: number;
      operationId: string;
    }) => archiveMedia(assetId, revision, operationId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['adminMedia'] });
      await client.invalidateQueries({ queryKey: ['adminCatalog'] });
      await client.invalidateQueries({ queryKey: ['adminMarketing'] });
    },
  });
  useMediaError(archive.error);
  return {
    session,
    query,
    archive,
    refresh: () => query.refetch({ cancelRefetch: false }),
    confirmed: async () => {
      await client.invalidateQueries({ queryKey: ['adminMedia'] });
      await client.invalidateQueries({ queryKey: ['adminCatalog'] });
      await client.invalidateQueries({ queryKey: ['adminMarketing'] });
    },
    pendingChanged: () =>
      session
        ? client.invalidateQueries({
            queryKey: [
              'adminMedia',
              STAGING_PROJECT_ID,
              catalogOwner(session),
              'pending',
            ],
          })
        : Promise.resolve(),
  };
}

export function useApprovedMediaAssets(
  search: string,
  scope: 'catalog' | 'promotions' = 'catalog',
) {
  const session = useMediaSession(scope);
  const query = useInfiniteQuery({
    queryKey: session
      ? [
          scope === 'catalog' ? 'adminCatalog' : 'adminMarketing',
          STAGING_PROJECT_ID,
          catalogOwner(session),
          'approved-media-assets',
          search,
        ]
      : [
          scope === 'catalog' ? 'adminCatalog' : 'adminMarketing',
          'inactive',
          'media-assets',
        ],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      (scope === 'catalog' ? listApprovedMedia : listApprovedBannerMedia)(
        {
          limit: 25,
          ...(search ? { searchPrefix: search } : {}),
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useMediaError(query.error);
  return { session, query };
}

export function usePendingMedia() {
  const session = useMediaSession('media');
  const query = useInfiniteQuery({
    queryKey: session
      ? ['adminMedia', STAGING_PROJECT_ID, catalogOwner(session), 'pending']
      : ['adminMedia', 'inactive', 'pending'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listPendingMedia(pageParam || undefined, signal),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useMediaError(query.error);
  return query;
}
