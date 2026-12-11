import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import {
  CatalogFailure,
  catalogKey,
  catalogOwner,
} from '@/lib/catalog/catalog';
import {
  archiveMedia,
  listApprovedMedia,
  listMedia,
  listPendingMedia,
  type MediaFilters,
} from '../services/media.service';

export function useMediaSession(scope: 'media' | 'catalog') {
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

export function useApprovedMediaAssets(search: string) {
  const session = useMediaSession('catalog');
  const query = useInfiniteQuery({
    queryKey: session
      ? catalogKey(session, STAGING_PROJECT_ID, 'products', [
          'approved-media-assets',
          search,
        ])
      : ['adminCatalog', 'inactive', 'media-assets'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listApprovedMedia(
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
