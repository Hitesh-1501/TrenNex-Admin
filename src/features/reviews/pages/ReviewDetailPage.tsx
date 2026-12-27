import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { useAuthorization } from '@/features/authorization';
import { useReviewDetail } from '../hooks/useReviews';
import {
  reviewActionSchema,
  reviewMutationRequestSchema,
  type ReviewMutationRequest,
} from '../schemas/reviews.schema';
import {
  moderateReview,
  reconcileReview,
  ReviewFailure,
  reviewReadMessage,
} from '../services/reviews.service';
import {
  addReviewAttempt,
  readReviewJournal,
  removeReviewAttempt,
  type ReviewAttempt,
} from '../utils/review-journal';

const reasons = {
  APPROVE_REVIEW: ['MEETS_POLICY'],
  REJECT_REVIEW: ['SPAM', 'ABUSE', 'IRRELEVANT', 'POLICY_VIOLATION'],
  HIDE_REVIEW: ['SPAM', 'ABUSE', 'POLICY_VIOLATION'],
} as const;
type Action = keyof typeof reasons;
const resultingState: Record<Action, 'APPROVED' | 'REJECTED' | 'HIDDEN'> = {
  APPROVE_REVIEW: 'APPROVED',
  REJECT_REVIEW: 'REJECTED',
  HIDE_REVIEW: 'HIDDEN',
};
export function ReviewDetailPage() {
  const { reviewId = '' } = useParams();
  const valid = /^[A-Za-z0-9_-]{1,128}$/.test(reviewId);
  const { session, query } = useReviewDetail(valid ? reviewId : null);
  const { failClosed } = useAuthorization();
  const [selected, setSelected] = useState<Action | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [attemptOverride, setAttempt] = useState<
    ReviewAttempt | null | undefined
  >(undefined);
  const resolving = useRef(false);
  const restoredChecked = useRef<string | null>(null);
  const submitting = useRef<string | null>(null);
  const data = session ? query.data?.result : null;
  const current = Boolean(
    data && selected && data.allowedActions.includes(selected),
  );

  const restored = useMemo(() => {
    if (!session || !valid) return { attempt: null, issue: '' };
    try {
      const found =
        readReviewJournal(session.uid, session.grantVersion).find(
          (value) => value.request.reviewId === reviewId,
        ) ?? null;
      return { attempt: found, issue: '' };
    } catch (error) {
      return {
        attempt: null,
        issue:
          error instanceof Error
            ? error.message
            : 'Recovery storage unavailable.',
      };
    }
  }, [session, reviewId, valid]);
  const attempt =
    attemptOverride === undefined ? restored.attempt : attemptOverride;
  const storageIssue = restored.issue;

  const checkStatus = useCallback(
    async (value: ReviewAttempt | null = attempt) => {
      if (
        !session ||
        !value ||
        resolving.current ||
        value.actorUid !== session.uid ||
        value.grantVersion !== session.grantVersion
      )
        return;
      resolving.current = true;
      setBusy(true);
      try {
        const outcome = await reconcileReview(value.request.operationId);
        if (outcome.result.outcome === 'COMMITTED') {
          if (
            outcome.result.result.reviewId !== value.request.reviewId ||
            outcome.result.result.moderationStatus !==
              resultingState[value.request.action] ||
            outcome.result.result.revision !==
              value.request.expectedRevision + 1
          ) {
            setNotice(
              'Trusted operation result did not match the saved request. Keep the record for assisted recovery.',
            );
            return;
          }
          const refreshed = await query.refetch();
          if (refreshed.isError) {
            setNotice(
              'Action committed. Refresh the review before another action.',
            );
            return;
          }
          removeReviewAttempt(
            session.uid,
            session.grantVersion,
            value.request.operationId,
          );
          setAttempt(null);
          setNotice('Review action confirmed.');
        } else
          setNotice(
            'Outcome unconfirmed. Keep this attempt and check trusted status later.',
          );
      } catch (error) {
        if (
          error instanceof ReviewFailure &&
          (error.kind === 'denied' || error.kind === 'expired')
        )
          failClosed(error.kind);
        setNotice(
          'Could not confirm the operation. Keep this attempt and try status reconciliation later.',
        );
      } finally {
        setBusy(false);
        resolving.current = false;
      }
    },
    [session, attempt, query, failClosed],
  );

  useEffect(() => {
    if (
      attempt &&
      attempt.request.operationId !== submitting.current &&
      attempt.request.operationId !== restoredChecked.current &&
      !resolving.current
    ) {
      restoredChecked.current = attempt.request.operationId;
      void checkStatus(attempt);
    }
    // Restored entries reconcile only; this effect never submits a mutation.
  }, [attempt, checkStatus]);

  async function confirm() {
    if (
      !session ||
      !data ||
      !current ||
      !selected ||
      busy ||
      attempt ||
      storageIssue
    )
      return;
    const request = {
      reviewId,
      action: selected,
      expectedRevision: data.revision,
      operationId: crypto.randomUUID(),
      reasonCode: reason,
    } as ReviewMutationRequest;
    if (!reviewMutationRequestSchema.safeParse(request).success) return;
    setBusy(true);
    try {
      addReviewAttempt(session.uid, session.grantVersion, request);
      const saved: ReviewAttempt = {
        actorUid: session.uid,
        grantVersion: session.grantVersion,
        projectId: STAGING_PROJECT_ID,
        request,
      };
      submitting.current = request.operationId;
      setAttempt(saved);
      setSelected(null);
      const response = await moderateReview(request);
      if (
        response.result.reviewId !== reviewId ||
        response.result.moderationStatus !== resultingState[request.action] ||
        response.result.revision !== request.expectedRevision + 1
      )
        throw new ReviewFailure('invalid-response');
      await checkStatus(saved);
    } catch (error) {
      if (
        error instanceof ReviewFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      setNotice(
        error instanceof ReviewFailure
          ? 'The outcome is unconfirmed. Check trusted status before another action.'
          : 'Review action was not submitted because durable recovery storage is unavailable.',
      );
    } finally {
      submitting.current = null;
      setBusy(false);
    }
  }

  async function retryExact() {
    if (
      !session ||
      !attempt ||
      !attemptOverride ||
      busy ||
      attempt.actorUid !== session.uid ||
      attempt.grantVersion !== session.grantVersion
    )
      return;
    setBusy(true);
    try {
      await moderateReview(attempt.request);
      await checkStatus(attempt);
    } catch (error) {
      if (
        error instanceof ReviewFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      setNotice('Exact request outcome is unconfirmed. Check trusted status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack catalog-page order-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/reviews">
            ← Reviews
          </Link>
          <span className="eyebrow">OPERATIONS / STAGING</span>
          <h1>Review detail</h1>
          <p>Trusted purchase evidence and moderation state.</p>
        </div>
        <Button
          variant="secondary"
          busy={query.isFetching}
          busyLabel="Refreshing…"
          onClick={() => void query.refetch()}
        >
          Refresh
        </Button>
      </header>
      {notice && (
        <section className="surface order-operation" role="status">
          {notice}
        </section>
      )}
      {storageIssue && (
        <section className="surface catalog-state" role="alert">
          {storageIssue}
        </section>
      )}
      {attempt && (
        <section className="surface order-operation" role="status">
          <strong>Moderation outcome needs confirmation</strong>
          <p>
            The saved request remains pending until the trusted backend confirms
            its result.
          </p>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void checkStatus()}
          >
            Check trusted status
          </Button>
          {attemptOverride && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void retryExact()}
            >
              Retry exact request
            </Button>
          )}
        </section>
      )}
      {!valid ? (
        <section className="surface catalog-state">
          Invalid review link.
        </section>
      ) : !session ? (
        <section className="surface catalog-state">
          Review access is unavailable.
        </section>
      ) : query.isPending ? (
        <CatalogLoading label="Loading review detail" detail />
      ) : query.isError ? (
        <section className="surface catalog-state" role="alert">
          <h2>Review detail unavailable</h2>
          <p>{reviewReadMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      ) : data ? (
        <section className="surface order-panel">
          <h2>{data.title || 'Customer review'}</h2>
          <p>
            {data.rating} / 5 · {data.moderationStatus} · Verified purchase
          </p>
          <p>
            Product: {data.productName} ({data.productId}) · Variant:{' '}
            {data.variantName || data.variantId}
          </p>
          <p>
            Delivered:{' '}
            {data.deliveredAt
              ? new Date(data.deliveredAt).toLocaleString()
              : 'Unavailable'}
          </p>
          <p>Submitted: {new Date(data.createdAt).toLocaleString()}</p>
          <p>
            Updated: {new Date(data.updatedAt).toLocaleString()} · Revision{' '}
            {data.revision}
          </p>
          <p>
            Current purchase eligibility:{' '}
            {data.returnEligible ? 'Eligible' : 'Not eligible for approval'}
          </p>
          <p className="order-wrap">{data.text}</p>
          {data.readOnlyReason && (
            <p>Approval is unavailable: {data.readOnlyReason}</p>
          )}
          <div className="catalog-form-actions">
            {data.allowedActions
              .filter((action) => reviewActionSchema.safeParse(action).success)
              .map((action) => (
                <Button
                  key={action}
                  disabled={busy || Boolean(attempt) || Boolean(storageIssue)}
                  onClick={() => {
                    setSelected(action);
                    setReason('');
                  }}
                >
                  {action === 'APPROVE_REVIEW'
                    ? 'Approve Review'
                    : action === 'REJECT_REVIEW'
                      ? 'Reject Review'
                      : 'Hide Review'}
                </Button>
              ))}
          </div>
        </section>
      ) : null}
      <CatalogDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        busy={busy}
        title="Confirm review moderation"
        description="This trusted action uses the displayed revision. Review the current state before confirming."
      >
        <div className="order-packing-dialog">
          <p>
            {selected === 'APPROVE_REVIEW'
              ? 'Approval publishes this review and adds its verified rating.'
              : selected === 'HIDE_REVIEW'
                ? 'Hiding removes public visibility and its rating contribution.'
                : 'Rejection keeps the review private.'}
          </p>
          <label>
            Reason
            <select
              className="field"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option value="">Select a reason</option>
              {selected &&
                reasons[selected].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
            </select>
          </label>
          {!current && (
            <p role="alert">
              The review changed. Refresh before another action.
            </p>
          )}
          <div className="catalog-form-actions">
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button
              disabled={!current || !reason || busy || Boolean(attempt)}
              onClick={() => void confirm()}
            >
              Confirm
            </Button>
          </div>
        </div>
      </CatalogDialog>
    </div>
  );
}
