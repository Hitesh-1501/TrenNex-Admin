import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { bannerMessage } from '../utils/banner-message';
import { useBannerOperation } from '../hooks/useBannerOperation';

export function BannerRecoveryNotice() {
  const { recovery, pending, busy, retry, reconcile } = useBannerOperation();
  const [message, setMessage] = useState('');
  if (!recovery) return null;
  const same = recovery !== 'corrupt' && recovery !== 'foreign';
  return (
    <section className="surface catalog-state" role="alert">
      <h2>Banner operation requires reconciliation</h2>
      <p>
        {recovery === 'corrupt'
          ? 'Recovery evidence is unreadable. Stop new changes and contact an operator.'
          : recovery === 'foreign'
            ? 'An operation from another account or grant remains unresolved in this browser tab. Return to that account for trusted reconciliation.'
            : recovery.collision
              ? 'This operation ID was used by a different request. Keep the ID and request operator reconciliation; automatic retry is unsafe.'
              : 'A previous banner change has an unconfirmed outcome. New banner changes are paused.'}
      </p>
      {same && !recovery.collision && (
        <p className="catalog-id">
          {recovery.action} · Operation {recovery.operationId}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {same && (
        <div className="catalog-actions">
          <Button
            busy={busy}
            busyLabel="Checking…"
            onClick={() => {
              void reconcile()
                .then((state) =>
                  setMessage(
                    state === 'COMMITTED'
                      ? 'The trusted backend confirmed the change. Banner data is refreshing.'
                      : 'Still unconfirmed. Keep this operation ID and request operator reconciliation.',
                  ),
                )
                .catch((error: unknown) => setMessage(bannerMessage(error)));
            }}
          >
            Check trusted status
          </Button>
          {pending && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void retry()
                  .then(() => setMessage('Trusted change confirmed.'))
                  .catch((error: unknown) => setMessage(bannerMessage(error)))
              }
            >
              Retry identical request
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
