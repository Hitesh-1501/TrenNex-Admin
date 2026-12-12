import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { catalogMessage } from '@/lib/catalog/catalog';
import { useMarketingOperation } from '../context/marketing-operation-context';
import { CouponCodeDialog } from './CouponCodeDialog';

export function MarketingRecoveryNotice() {
  const { recovery, pending, busy, retry, reconcile } = useMarketingOperation();
  const [message, setMessage] = useState('');
  const [code, setCode] = useState<string | null>(null);
  if (!recovery)
    return <CouponCodeDialog code={code} onClose={() => setCode(null)} />;
  const owned = recovery !== 'corrupt' && recovery !== 'foreign';
  const resolved = (
    result: { coupon?: { id: string }; code?: string } | null,
  ) => {
    if (result?.code) setCode(result.code);
    setMessage(
      'The trusted backend confirmed the change. Marketing data is refreshing.',
    );
  };
  return (
    <section className="surface catalog-state" role="alert">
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
          <Button
            busy={busy}
            onClick={() =>
              void reconcile()
                .then((response) =>
                  response.state === 'COMMITTED'
                    ? resolved(
                        response.result && 'coupon' in response.result
                          ? response.result
                          : null,
                      )
                    : setMessage(
                        'Still unconfirmed. Preserve the operation ID and request operator review.',
                      ),
                )
                .catch((error: unknown) => setMessage(catalogMessage(error)))
            }
          >
            Check trusted status
          </Button>
          {pending && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void retry()
                  .then((result) =>
                    resolved(result && 'coupon' in result ? result : null),
                  )
                  .catch((error: unknown) => setMessage(catalogMessage(error)))
              }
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
