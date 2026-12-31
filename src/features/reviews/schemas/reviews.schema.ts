import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const operationId = z.string().regex(/^[A-Za-z0-9_-]{10,128}$/);
const timestamp = z.string().datetime({ offset: false });
const status = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN']);
export const reviewActionSchema = z.enum([
  'APPROVE_REVIEW',
  'REJECT_REVIEW',
  'HIDE_REVIEW',
]);
export const reviewReasonSchema = z.enum([
  'MEETS_POLICY',
  'SPAM',
  'ABUSE',
  'IRRELEVANT',
  'POLICY_VIOLATION',
]);
const summary = z.strictObject({
  reviewId: id,
  productId: id,
  variantId: id,
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120),
  preview: z.string().max(160),
  verifiedPurchase: z.literal(true),
  moderationStatus: status,
  revision: z.number().int().min(1),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export const reviewListRequestSchema = z.strictObject({
  status: status.optional(),
  productId: id.optional(),
  rating: z.number().int().min(1).max(5).optional(),
  limit: z.number().int().min(1).max(25),
  cursor: z.string().min(3).max(2048).optional(),
});
export const reviewListResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    reviews: z.array(summary).max(25),
    nextCursor: z.string().min(3).max(2048).nullable(),
  }),
});
export const reviewDetailResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: summary.extend({
    text: z.string().min(1).max(2000),
    productName: z.string().min(1).max(200),
    variantName: z.string().max(200).nullable(),
    deliveredAt: timestamp.nullable(),
    returnEligible: z.boolean(),
    allowedActions: z.array(reviewActionSchema).max(2),
    readOnlyReason: z.literal('PURCHASE_INELIGIBLE').nullable(),
  }),
});
export const reviewMutationRequestSchema = z
  .strictObject({
    reviewId: id,
    action: reviewActionSchema,
    expectedRevision: z.number().int().min(1),
    operationId,
    reasonCode: reviewReasonSchema,
  })
  .superRefine((value, ctx) => {
    const allowed =
      value.action === 'APPROVE_REVIEW'
        ? ['MEETS_POLICY']
        : value.action === 'REJECT_REVIEW'
          ? ['SPAM', 'ABUSE', 'IRRELEVANT', 'POLICY_VIOLATION']
          : ['SPAM', 'ABUSE', 'POLICY_VIOLATION'];
    if (!allowed.includes(value.reasonCode))
      ctx.addIssue({ code: 'custom', message: 'Invalid reason for action.' });
  });
const result = z.strictObject({
  reviewId: id,
  moderationStatus: status,
  revision: z.number().int().min(2),
});
export const reviewMutationResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result,
});
export const reviewReconciliationResponseSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.discriminatedUnion('outcome', [
    z.strictObject({ outcome: z.literal('UNCONFIRMED'), result: z.null() }),
    z.strictObject({ outcome: z.literal('COMMITTED'), result }),
  ]),
});
export type ReviewListRequest = z.infer<typeof reviewListRequestSchema>;
export type ReviewMutationRequest = z.infer<typeof reviewMutationRequestSchema>;
