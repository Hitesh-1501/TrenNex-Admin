import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  CatalogFailure,
  catalogMessage,
  catalogOwner,
  type Brand,
  type Category,
} from '@/lib/catalog/catalog';
import { useCatalogView } from '../CatalogViewContext';
import type { AdminSession } from '@/features/authorization';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';

export function CatalogLifecycleDialog({
  open,
  onOpenChange,
  entity,
  record,
  session,
  name,
  active,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  entity: 'category' | 'brand';
  record: Category | Brand;
  session: AdminSession;
  name: string;
  active: boolean;
  pending: boolean;
  onConfirm: (operationId: string) => Promise<void>;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const slot = entity === 'category' ? 'categoryActive' : 'brandActive';
  const owner = catalogOwner(session);
  const savedAttempt = attempts[slot]?.owner === owner ? attempts[slot] : null;
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const verb = active ? 'Deactivate' : 'Activate';
  return (
    <CatalogDialog
      open={open}
      busy={pending || savedAttempt?.status === 'pending'}
      onOpenChange={onOpenChange}
      title={`${verb} ${entity}`}
      description={`Confirm ${verb.toLowerCase()} for ${name}. No related records will be changed automatically.`}
    >
      <p className="catalog-note">
        {entity === 'category'
          ? active
            ? 'Deactivation may be blocked by active products, descendants or category banners.'
            : 'Root activation requires an approved icon. Active subcategories are unavailable.'
          : active
            ? 'Deactivation may be blocked by active products.'
            : 'The trusted backend will confirm this change.'}
      </p>
      {error && (
        <p role="alert" className="catalog-error">
          {error}
        </p>
      )}
      <div className="catalog-form-actions">
        <Button
          variant="secondary"
          onClick={() => onOpenChange(false)}
          disabled={pending || savedAttempt?.status === 'pending'}
        >
          Cancel
        </Button>
        <Button
          variant={active ? 'destructive' : 'primary'}
          busy={pending || savedAttempt?.status === 'pending'}
          busyLabel={`${active ? 'Deactivating' : 'Activating'}…`}
          disabled={
            pending || (typeof navigator !== 'undefined' && !navigator.onLine)
          }
          onClick={async () => {
            setError('');
            if (savedAttempt && savedAttempt.record?.id !== record.id) {
              setError(
                'Resolve the previous unconfirmed catalog change first.',
              );
              return;
            }
            if (
              submitting.current ||
              pending ||
              savedAttempt?.status === 'pending'
            )
              return;
            const operationId =
              savedAttempt?.operationId ?? crypto.randomUUID();
            const signature = `${entity}:${record.id}:${record.revision}:${!active}`;
            if (savedAttempt && savedAttempt.signature !== signature) {
              setError(
                'Refresh and review this changed record before another action.',
              );
              return;
            }
            submitting.current = true;
            const request =
              entity === 'category'
                ? {
                    categoryId: record.id,
                    expectedRevision: record.revision,
                    active: !active,
                    operationId,
                  }
                : {
                    brandId: record.id,
                    expectedRevision: record.revision,
                    active: !active,
                    operationId,
                  };
            recordAttempt(slot, {
              owner,
              signature,
              operationId,
              request,
              record,
              status: 'pending',
            });
            try {
              await onConfirm(operationId);
              settleAttempt(slot, operationId, null);
              onOpenChange(false);
            } catch (failure) {
              const uncertain =
                !(failure instanceof CatalogFailure) ||
                ['uncertain', 'offline', 'invalid-response'].includes(
                  failure.kind,
                );
              settleAttempt(slot, operationId, uncertain ? 'uncertain' : null);
              setError(catalogMessage(failure));
            } finally {
              submitting.current = false;
            }
          }}
        >
          {`${verb} ${entity}`}
        </Button>
      </div>
    </CatalogDialog>
  );
}
