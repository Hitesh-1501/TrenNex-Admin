import { z } from 'zod';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';
import {
  reviewDetailResponseSchema,
  reviewListRequestSchema,
  reviewListResponseSchema,
  reviewMutationRequestSchema,
  reviewMutationResponseSchema,
  reviewReconciliationResponseSchema,
  type ReviewListRequest,
  type ReviewMutationRequest,
} from '../schemas/reviews.schema';

export class ReviewFailure extends Error {
  constructor(
    public readonly kind:
      | 'denied'
      | 'expired'
      | 'invalid-response'
      | 'conflict'
      | 'restricted'
      | 'identity'
      | 'offline'
      | 'uncertain',
  ) {
    super(kind);
  }
}
export function reviewReadMessage(error: unknown) {
  const kind = error instanceof ReviewFailure ? error.kind : 'uncertain';
  return {
    denied: 'Review access is unavailable.',
    expired: 'Sign in again.',
    'invalid-response':
      'The service returned review data that did not match the approved contract.',
    conflict: 'Review data changed. Refresh and try again.',
    restricted: 'Review data is unavailable. Try again later.',
    identity: 'Review data is unavailable. Try again later.',
    offline: 'You are offline. Reconnect and try again.',
    uncertain: 'Could not load reviews. Try again later.',
  }[kind];
}
function classify(error: unknown): ReviewFailure {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  const kinds: Record<string, ReviewFailure['kind']> = {
    'functions/unauthenticated': 'expired',
    'functions/permission-denied': 'denied',
    'functions/aborted': 'conflict',
    'functions/failed-precondition': 'restricted',
    'functions/already-exists': 'identity',
  };
  return new ReviewFailure(
    kinds[code] ??
      (typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'uncertain'),
  );
}
async function call<Req, Res>(
  name: string,
  request: Req,
  requestSchema: z.ZodType<Req>,
  responseSchema: z.ZodType<Res>,
  signal?: AbortSignal,
): Promise<Res> {
  const input = requestSchema.safeParse(request);
  if (!input.success) throw new ReviewFailure('restricted');
  if (signal?.aborted) throw new ReviewFailure('uncertain');
  let data: unknown;
  try {
    const { functions, sdk } = await getStagingFirebaseFunctions(
      import.meta.env,
    );
    if (signal?.aborted) throw new ReviewFailure('uncertain');
    data = (
      await sdk.httpsCallable<Req, unknown>(functions, name, {
        timeout: 60000,
      })(input.data)
    ).data;
  } catch (error) {
    throw classify(error);
  }
  if (signal?.aborted) throw new ReviewFailure('uncertain');
  const output = responseSchema.safeParse(data);
  if (!output.success) throw new ReviewFailure('invalid-response');
  return output.data;
}
const idRequest = z.strictObject({
  reviewId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
});
const operationRequest = z.strictObject({
  operationId: z.string().regex(/^[A-Za-z0-9_-]{10,128}$/),
});
export const listReviews = (request: ReviewListRequest, signal?: AbortSignal) =>
  call(
    'listAdminReviews',
    request,
    reviewListRequestSchema,
    reviewListResponseSchema,
    signal,
  );
export const getReview = (reviewId: string, signal?: AbortSignal) =>
  call(
    'getAdminReview',
    { reviewId },
    idRequest,
    reviewDetailResponseSchema,
    signal,
  );
export const moderateReview = (request: ReviewMutationRequest) =>
  call(
    'moderateAdminReview',
    request,
    reviewMutationRequestSchema,
    reviewMutationResponseSchema,
  );
export const reconcileReview = (operationId: string) =>
  call(
    'reconcileAdminReviewOperation',
    { operationId },
    operationRequest,
    reviewReconciliationResponseSchema,
  );
