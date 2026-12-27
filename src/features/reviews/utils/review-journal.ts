import { STAGING_PROJECT_ID } from '@/config/environment';
import {
  reviewMutationRequestSchema,
  type ReviewMutationRequest,
} from '../schemas/reviews.schema';

export type ReviewAttempt = {
  actorUid: string;
  grantVersion: number;
  projectId: string;
  request: ReviewMutationRequest;
};
const LIMIT = 20;
const key = (uid: string, grantVersion: number) =>
  `trennex:admin-review-operations:v1:${STAGING_PROJECT_ID}:${uid}:${grantVersion}`;
export function readReviewJournal(
  uid: string,
  grantVersion: number,
): ReviewAttempt[] {
  try {
    const raw = localStorage.getItem(key(uid, grantVersion));
    if (!raw) return [];
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values) || values.length > LIMIT) throw Error();
    const operations = new Set<string>();
    const reviews = new Set<string>();
    return values.map((item) => {
      if (
        !item ||
        typeof item !== 'object' ||
        !('request' in item) ||
        !('actorUid' in item) ||
        !('grantVersion' in item) ||
        !('projectId' in item)
      )
        throw Error();
      const value = item as ReviewAttempt;
      if (
        Object.keys(value).sort().join(',') !==
        'actorUid,grantVersion,projectId,request'
      )
        throw Error();
      const request = reviewMutationRequestSchema.parse(value.request);
      if (
        value.actorUid !== uid ||
        value.grantVersion !== grantVersion ||
        value.projectId !== STAGING_PROJECT_ID
      )
        throw Error();
      if (operations.has(request.operationId) || reviews.has(request.reviewId))
        throw Error();
      operations.add(request.operationId);
      reviews.add(request.reviewId);
      return {
        actorUid: uid,
        grantVersion,
        projectId: STAGING_PROJECT_ID,
        request,
      };
    });
  } catch {
    throw new Error('Stored review operation records need assisted recovery.');
  }
}
function write(uid: string, version: number, records: ReviewAttempt[]) {
  if (records.length > LIMIT)
    throw new Error('Review operation journal is full.');
  localStorage.setItem(key(uid, version), JSON.stringify(records));
}
export function addReviewAttempt(
  uid: string,
  version: number,
  request: ReviewMutationRequest,
) {
  const records = readReviewJournal(uid, version);
  if (records.some((value) => value.request.reviewId === request.reviewId))
    throw new Error(
      'Resolve the existing review operation before another action.',
    );
  write(uid, version, [
    ...records,
    {
      actorUid: uid,
      grantVersion: version,
      projectId: STAGING_PROJECT_ID,
      request,
    },
  ]);
}
export function removeReviewAttempt(
  uid: string,
  version: number,
  operationId: string,
) {
  write(
    uid,
    version,
    readReviewJournal(uid, version).filter(
      (value) => value.request.operationId !== operationId,
    ),
  );
}
