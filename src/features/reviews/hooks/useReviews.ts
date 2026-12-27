import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import {
  getReview,
  listReviews,
  ReviewFailure,
} from '../services/reviews.service';
import type { ReviewListRequest } from '../schemas/reviews.schema';

export function useReviewSession() {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('reviews')
    ? state.session
    : null;
}
function useFailClosed(error: unknown) {
  const { failClosed } = useAuthorization();
  useEffect(() => {
    if (
      error instanceof ReviewFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  }, [error, failClosed]);
}
export function reviewKey(
  uid: string,
  version: number,
  kind: string,
  value: unknown,
) {
  return [
    'adminReviews',
    STAGING_PROJECT_ID,
    uid,
    version,
    kind,
    value,
  ] as const;
}
export function useReviewList(request: Omit<ReviewListRequest, 'cursor'>) {
  const session = useReviewSession();
  const query = useInfiniteQuery({
    queryKey: session
      ? reviewKey(session.uid, session.grantVersion, 'list', request)
      : ['adminReviews', 'inactive'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listReviews(
        { ...request, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor ?? undefined,
    maxPages: 5,
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return { session, query };
}
export function useReviewDetail(reviewId: string | null) {
  const session = useReviewSession();
  const query = useQuery({
    queryKey:
      session && reviewId
        ? reviewKey(session.uid, session.grantVersion, 'detail', reviewId)
        : ['adminReviews', 'inactive', 'detail'],
    enabled: Boolean(session && reviewId),
    queryFn: ({ signal }) => getReview(reviewId!, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return { session, query };
}
