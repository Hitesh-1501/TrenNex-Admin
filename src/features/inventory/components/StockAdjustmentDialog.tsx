import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import type { InventoryRow } from '../schemas/inventory.schema';
import type { StockAdjustment } from '../services/inventory.service';
import { proposedAdjustment, type AdjustmentFields } from '../utils/adjustment';

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  record,
  latest,
  busy,
  attempt,
  onAdjust,
  onRetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: InventoryRow;
  latest: InventoryRow;
  busy: boolean;
  attempt: StockAdjustment | null;
  onAdjust: (request: Omit<StockAdjustment, 'operationId'>) => Promise<void>;
  onRetry: () => Promise<void>;
}) {
  const [reviewed, setReviewed] = useState(record);
  const [prepared, setPrepared] = useState<Exclude<
    ReturnType<typeof proposedAdjustment>,
    { error: string }
  > | null>(null);
  const [error, setError] = useState('');
  const form = useForm<AdjustmentFields>({
    defaultValues: {
      mode:
        !record.active || record.productStatus === 'ARCHIVED' ? 'SET' : 'ADD',
      quantity: '',
      reasonCode:
        !record.active || record.productStatus === 'ARCHIVED'
          ? 'COUNT_CORRECTION'
          : 'RECEIPT',
      note: '',
    },
  });
  const mode = useWatch({ control: form.control, name: 'mode' });
  const needsReview =
    latest.revision !== reviewed.revision ||
    latest.onHand !== reviewed.onHand ||
    latest.reserved !== reviewed.reserved ||
    latest.active !== reviewed.active ||
    latest.productStatus !== reviewed.productStatus;
  const prepare = form.handleSubmit((fields) => {
    setError('');
    const result = proposedAdjustment(reviewed, fields);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setPrepared(result);
  });
  return (
    <CatalogDialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
      title={`Adjust ${record.sku}`}
      description="Review current stock and confirm a trusted inventory change."
      busy={busy}
    >
      <div className="inventory-adjustment">
        <div
          className="inventory-quantities"
          aria-label="Reviewed stock quantities"
        >
          <div>
            <span>On hand</span>
            <strong>{reviewed.onHand}</strong>
          </div>
          <div>
            <span>Reserved</span>
            <strong>{reviewed.reserved}</strong>
          </div>
          <div>
            <span>Available</span>
            <strong>{reviewed.available}</strong>
          </div>
          <div>
            <span>Revision</span>
            <strong>{reviewed.revision}</strong>
          </div>
        </div>
        {needsReview && (
          <div role="alert" className="catalog-error">
            Stock or catalog status changed while this dialog was open. Review
            the refreshed quantities before submitting.
            <Button
              variant="secondary"
              onClick={() => {
                setReviewed(latest);
                setPrepared(null);
                setError('');
              }}
            >
              Review refreshed stock
            </Button>
          </div>
        )}
        {attempt ? (
          <div className="catalog-state" role="alert">
            <p>
              Outcome unconfirmed. Keep operation{' '}
              <span className="catalog-id">{attempt.operationId}</span> and
              retry the exact same action or check its trusted status from the
              inventory page.
            </p>
            <Button
              variant="secondary"
              busy={busy}
              busyLabel="Checking…"
              onClick={() => void onRetry()}
            >
              Retry same operation
            </Button>
          </div>
        ) : prepared ? (
          <div className="inventory-confirm">
            <h3>Confirm adjustment</h3>
            <p>
              On hand:{' '}
              <strong>
                {reviewed.onHand} → {prepared.onHand}
              </strong>
            </p>
            <p>
              Available:{' '}
              <strong>
                {reviewed.available} → {prepared.available}
              </strong>
            </p>
            <p>
              Reserved remains <strong>{reviewed.reserved}</strong>. Expected
              revision: {reviewed.revision}.
            </p>
            <div className="catalog-form-actions">
              <Button variant="secondary" onClick={() => setPrepared(null)}>
                Back to edit
              </Button>
              <Button
                disabled={needsReview || busy}
                busy={busy}
                busyLabel="Saving…"
                onClick={() => void onAdjust(prepared.request)}
              >
                Confirm stock change
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="catalog-form"
            onSubmit={(event) => void prepare(event)}
          >
            <label>
              Adjustment
              <select
                className="field"
                {...form.register('mode', {
                  onChange: (event) => {
                    const value = (event.target as HTMLSelectElement).value;
                    form.setValue(
                      'reasonCode',
                      value === 'SET'
                        ? 'COUNT_CORRECTION'
                        : value === 'REMOVE'
                          ? 'DAMAGE'
                          : 'RECEIPT',
                    );
                  },
                })}
              >
                {record.active && record.productStatus !== 'ARCHIVED' && (
                  <>
                    <option value="ADD">Add stock</option>
                    <option value="REMOVE">Remove stock</option>
                  </>
                )}
                <option value="SET">Correct on-hand quantity</option>
              </select>
            </label>
            <label>
              {mode === 'SET' ? 'New on-hand quantity' : 'Quantity to change'}
              <input
                className="field"
                inputMode="numeric"
                autoComplete="off"
                {...form.register('quantity', { required: true })}
              />
            </label>
            <label>
              Reason
              <select className="field" {...form.register('reasonCode')}>
                {mode === 'ADD' && (
                  <>
                    <option value="RECEIPT">Receipt</option>
                    <option value="RETURN">Return</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="OTHER">Other</option>
                  </>
                )}
                {mode === 'REMOVE' && (
                  <>
                    <option value="DAMAGE">Damage</option>
                    <option value="TRANSFER">Transfer</option>
                    <option value="OTHER">Other</option>
                  </>
                )}
                {mode === 'SET' && (
                  <>
                    <option value="COUNT_CORRECTION">Count correction</option>
                    <option value="OTHER">Other</option>
                  </>
                )}
              </select>
            </label>
            <label>
              Note (optional)
              <input
                className="field"
                maxLength={200}
                {...form.register('note')}
              />
            </label>
            {error && (
              <p className="catalog-error" role="alert">
                {error}
              </p>
            )}
            {form.formState.errors.quantity && (
              <p className="catalog-error" role="alert">
                Enter a quantity.
              </p>
            )}
            <div className="catalog-form-actions">
              <Button type="submit" disabled={needsReview}>
                Preview adjustment
              </Button>
            </div>
          </form>
        )}
      </div>
    </CatalogDialog>
  );
}
