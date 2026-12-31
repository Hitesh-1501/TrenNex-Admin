import { beforeEach, describe, expect, it } from 'vitest';
import {
  reviewListResponseSchema,
  reviewDetailResponseSchema,
  reviewMutationRequestSchema,
  reviewMutationResponseSchema,
} from '../schemas/reviews.schema';
import {
  addReviewAttempt,
  readReviewJournal,
  removeReviewAttempt,
} from '../utils/review-journal';

const row = {
  reviewId: 'vr_abc',
  productId: 'prd_1',
  variantId: 'var_1',
  rating: 5,
  title: 'Good',
  preview: 'Nice',
  verifiedPurchase: true,
  moderationStatus: 'PENDING',
  revision: 1,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
};
const request = {
  reviewId: 'vr_abc',
  action: 'APPROVE_REVIEW',
  expectedRevision: 1,
  operationId: 'operation_12345',
  reasonCode: 'MEETS_POLICY',
};
beforeEach(() => localStorage.clear());
describe('review moderation contract', () => {
  it('accepts only bounded allowlisted summary and detail fields', () => {
    expect(
      reviewListResponseSchema.safeParse({
        schemaVersion: 1,
        result: { reviews: [row], nextCursor: null },
      }).success,
    ).toBe(true);
    expect(
      reviewListResponseSchema.safeParse({
        schemaVersion: 1,
        result: {
          reviews: [{ ...row, actorUid: 'private' }],
          nextCursor: null,
        },
      }).success,
    ).toBe(false);
    expect(
      reviewDetailResponseSchema.safeParse({
        schemaVersion: 1,
        result: {
          ...row,
          text: 'Nice',
          productName: 'Saree',
          variantName: null,
          deliveredAt: row.createdAt,
          returnEligible: true,
          allowedActions: ['APPROVE_REVIEW', 'REJECT_REVIEW'],
          readOnlyReason: null,
        },
      }).success,
    ).toBe(true);
  });
  it('rejects unapproved reason and server authority in mutation payload', () => {
    expect(reviewMutationRequestSchema.safeParse(request).success).toBe(true);
    expect(
      reviewMutationRequestSchema.safeParse({ ...request, reasonCode: 'SPAM' })
        .success,
    ).toBe(false);
    expect(
      reviewMutationRequestSchema.safeParse({
        ...request,
        verifiedPurchase: true,
      }).success,
    ).toBe(false);
    expect(
      reviewMutationResponseSchema.safeParse({
        schemaVersion: 1,
        result: {
          reviewId: request.reviewId,
          moderationStatus: 'APPROVED',
          revision: 2,
        },
      }).success,
    ).toBe(true);
  });
  it('stores only exact project, actor, grant and request identity', () => {
    addReviewAttempt('admin-a', 1, request as never);
    expect(readReviewJournal('admin-a', 1)).toHaveLength(1);
    expect(readReviewJournal('admin-b', 1)).toHaveLength(0);
    expect(() => addReviewAttempt('admin-a', 1, request as never)).toThrow();
    const raw = Object.values(localStorage).join(' ');
    expect(raw).not.toMatch(/customer|address|text|token|password/i);
    removeReviewAttempt('admin-a', 1, request.operationId);
    expect(readReviewJournal('admin-a', 1)).toHaveLength(0);
  });
  it('fails closed on malformed storage and never drops unresolved records to make room', () => {
    addReviewAttempt('admin-a', 1, request as never);
    const key = localStorage.key(0)!;
    localStorage.setItem(key, '{bad-json');
    expect(() => readReviewJournal('admin-a', 1)).toThrow();
    localStorage.clear();
    for (let index = 0; index < 20; index++)
      addReviewAttempt('admin-a', 1, {
        ...request,
        reviewId: `vr_${index}`,
        operationId: `operation_${index.toString().padStart(8, '0')}`,
      } as never);
    expect(() =>
      addReviewAttempt('admin-a', 1, {
        ...request,
        reviewId: 'vr_extra',
        operationId: 'operation_extra',
      } as never),
    ).toThrow();
    expect(readReviewJournal('admin-a', 1)).toHaveLength(20);
  });
});
