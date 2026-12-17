import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogFailure, catalogMessage } from '@/lib/catalog/catalog';
import { useMarketingOperation } from '../context/marketing-operation-context';
import { CouponCodeDialog } from './CouponCodeDialog';

export function MarketingRecoveryNotice() {
  const { recovery, pending, busy, retry, reconcile } = useMarketingOperation();
  const [message, setMessage] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [expiredCoupon, setExpiredCoupon] = useState<{
    id: string;
    label: string;
    codeLast4: string;
  } | null>(null);
  const [retryExpired, setRetryExpired] = useState(false);
  if (!recovery)
    return (
      <>
        {expiredCoupon && (
          <section className="surface catalog-state" role="status">
            <h2>Coupon code recovery expired</h2>
            <p>
              The trusted backend confirmed this coupon. Its generated code is
              no longer recoverable. Do not create another coupon for this
              operation.
            </p>
            <p>
              {expiredCoupon.label} · Code ••••{expiredCoupon.codeLast4}
            </p>
            <Link to={`/coupons/${expiredCoupon.id}`}>
              Manage the existing coupon
            </Link>
          </section>
        )}
        <CouponCodeDialog code={code} onClose={() => setCode(null)} />
      </>
    );
  const owned = recovery !== 'corrupt' && recovery !== 'foreign';
  const resolved = (
    result: { coupon?: { id: string }; code?: string } | null,
  ) => {
    if (result?.code) setCode(result.code);
    setMessage(
      'The trusted backend confirmed the change. Marketing data is refreshing.',
    );
  };
  const checkStatus = async () => {
    try {
      const response = await reconcile();
      if (response.state === 'RECOVERY_EXPIRED') {
        setCode(null);
        setExpiredCoupon({
          id: response.coupon.id,
          label: response.coupon.label,
          codeLast4: response.coupon.codeLast4,
        });
        setMessage(
          'Coupon code recovery expired. The existing coupon remains available to manage.',
        );
      } else if (response.state === 'COMMITTED') {
        resolved('coupon' in response.result ? response.result : null);
      } else {
        setMessage(
          'Still unconfirmed. Preserve the operation ID and request operator review.',
        );
      }
    } catch (error) {
      setMessage(catalogMessage(error));
    }
  };
  const retrySame = async () => {
    try {
      const result = await retry();
      resolved(result && 'coupon' in result ? result : null);
    } catch (error) {
      if (error instanceof CatalogFailure && error.kind === 'recovery-expired')
        setRetryExpired(true);
      setMessage(catalogMessage(error));
    }
  };
  return (
    <section
      className="surface catalog-state marketing-recovery-notice"
      role="alert"
    >
      <h2>Marketing operation requires reconciliation</h2>
      <p>
        {recovery === 'corrupt'
          ? 'Recovery evidence is unreadable. Stop changes and contact an operator.'
          : recovery === 'foreign'
            ? 'An operation from another account or grant remains unresolved. Return to that grant for trusted reconciliation.'
            : recovery.collision
              ? 'This operation ID was reused with a different request. Keep the ID for operator review.'
              : 'The outcome is unconfirmed. New marketing changes are paused until trusted reconciliation.'}
      </p>
      {owned && (
        <p className="catalog-id">
          {recovery.entity} · {recovery.action} · Operation{' '}
          {recovery.operationId}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {owned && !recovery.collision && (
        <div className="catalog-actions">
          <Button busy={busy} onClick={() => void checkStatus()}>
            Check trusted status
          </Button>
          {pending && !retryExpired && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void retrySame()}
            >
              Retry identical request
            </Button>
          )}
        </div>
      )}
      <CouponCodeDialog code={code} onClose={() => setCode(null)} />
    </section>
  );
}
