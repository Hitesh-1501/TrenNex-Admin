import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/forms/fields';
import { useCatalogView } from '@/features/catalog-view';
import type { AdminSession } from '@/features/authorization';
import {
  CatalogFailure,
  catalogMessage,
  catalogOwner,
  type VariantDetail,
} from '@/lib/catalog/catalog';
import {
  variantFormSchema,
  type VariantFormValues,
} from '../schemas/variant-form.schema';
import { buildVariantPatch, minorToRupees } from '../utils/variant-form';
import type { SaveVariant } from '../services/variants.service';
import { ApprovedMediaPicker } from '../../components/ApprovedMediaPicker';
import { ApprovedAssetPicker } from '@/features/media';

export function VariantForm({
  productId,
  record,
  session,
  pending,
  onSave,
  onClose,
}: {
  productId: string;
  record: VariantDetail | null;
  session: AdminSession;
  pending: boolean;
  onSave: (request: SaveVariant) => Promise<void>;
  onClose: () => void;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const owner = catalogOwner(session);
  const saved =
    attempts.variantSave?.owner === owner ? attempts.variantSave : null;
  const savedRequest = saved?.request as SaveVariant | undefined;
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema),
    defaultValues: {
      sku: savedRequest?.patch.sku ?? record?.sku ?? '',
      name: savedRequest?.patch.name ?? record?.name ?? '',
      priceRupees:
        savedRequest?.patch.priceMinor !== undefined
          ? minorToRupees(savedRequest.patch.priceMinor)
          : record
            ? minorToRupees(record.priceMinor)
            : '',
      mrpRupees:
        savedRequest?.patch.mrpMinor !== undefined
          ? minorToRupees(savedRequest.patch.mrpMinor)
          : record
            ? minorToRupees(record.mrpMinor)
            : '',
      sortOrder: savedRequest?.patch.sortOrder ?? record?.sortOrder ?? 0,
      attributes: Object.entries(
        savedRequest?.patch.attributes ?? record?.attributes ?? {},
      ).map(([key, value]) => ({ key, value })),
      sourceProductId:
        savedRequest?.patch.approvedMediaRef?.sourceProductId ?? '',
      sourceVariantId:
        savedRequest?.patch.approvedMediaRef?.sourceVariantId ?? '',
      approvedMediaAssetId: savedRequest?.patch.approvedMediaAssetId ?? '',
    },
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'attributes',
  });
  const submit = handleSubmit(async (values) => {
    if (values.sourceVariantId && !values.sourceProductId) {
      setError('Enter the source product ID before a source variant ID.');
      return;
    }
    let patch;
    try {
      patch = buildVariantPatch(values, record);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Review variant fields.',
      );
      return;
    }
    if (record && Object.keys(patch).length === 0) {
      setError('No changes to save.');
      return;
    }
    const signature = JSON.stringify({
      productId,
      id: record?.id,
      revision: record?.revision,
      patch,
    });
    if (saved && saved.signature !== signature) {
      setError(
        'Retry the unconfirmed request with its original details before starting another change.',
      );
      return;
    }
    if (pending || saved?.status === 'pending') return;
    const request: SaveVariant = saved
      ? savedRequest!
      : {
          productId,
          ...(record
            ? { variantId: record.id, expectedRevision: record.revision }
            : {}),
          operationId: crypto.randomUUID(),
          patch,
        };
    recordAttempt('variantSave', {
      owner,
      signature,
      operationId: request.operationId,
      request,
      record,
      status: 'pending',
    });
    setError('');
    try {
      await onSave(request);
      settleAttempt('variantSave', request.operationId, null);
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(
        'variantSave',
        request.operationId,
        uncertain ? 'uncertain' : null,
      );
      setError(catalogMessage(failure));
    }
  });
  return (
    <form
      className="catalog-form"
      onSubmit={(event) => {
        if (submitting.current) {
          event.preventDefault();
          return;
        }
        submitting.current = true;
        void submit(event).finally(() => {
          submitting.current = false;
        });
      }}
    >
      <div className="product-form-grid">
        <label>
          SKU <Input {...register('sku')} aria-invalid={Boolean(errors.sku)} />
        </label>
        <label>
          Name{' '}
          <Input {...register('name')} aria-invalid={Boolean(errors.name)} />
        </label>
      </div>
      {(errors.sku || errors.name) && (
        <p role="alert" className="field-error">
          Use a valid SKU and name.
        </p>
      )}
      <div className="product-form-grid">
        <label>
          Selling price (INR){' '}
          <Input
            inputMode="decimal"
            {...register('priceRupees')}
            aria-invalid={Boolean(errors.priceRupees)}
          />
        </label>
        <label>
          MRP (INR){' '}
          <Input
            inputMode="decimal"
            {...register('mrpRupees')}
            aria-invalid={Boolean(errors.mrpRupees)}
          />
        </label>
      </div>
      <p className="catalog-note">
        Prices are converted exactly to paise; MRP must be at least the selling
        price.
      </p>
      <label>
        Sort order{' '}
        <Input
          type="number"
          min="0"
          max="1000000"
          {...register('sortOrder', { valueAsNumber: true })}
          aria-invalid={Boolean(errors.sortOrder)}
        />
      </label>
      <fieldset className="variant-attributes">
        <legend>Attributes</legend>
        {fields.map((field, index) => (
          <div className="variant-attribute-row" key={field.id}>
            <label>
              Attribute name {index + 1}
              <Input
                {...register(`attributes.${index}.key`)}
                placeholder="Size"
              />
            </label>
            <label>
              Value {index + 1}
              <Input
                {...register(`attributes.${index}.value`)}
                placeholder="Medium"
              />
            </label>
            <Button
              variant="secondary"
              onClick={() => remove(index)}
              aria-label={`Remove attribute ${index + 1}`}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          disabled={fields.length >= 30}
          onClick={() => append({ key: '', value: '' })}
        >
          Add attribute
        </Button>
      </fieldset>
      <fieldset className="variant-attributes">
        <legend>Approved media library</legend>
        <ApprovedAssetPicker
          onSelect={(assetId) => {
            setValue('approvedMediaAssetId', assetId, { shouldValidate: true });
            setValue('sourceProductId', '');
            setValue('sourceVariantId', '');
          }}
        />
        <label>
          Selected media asset ID{' '}
          <Input readOnly {...register('approvedMediaAssetId')} />
        </label>
        <p className="catalog-note">
          Current image remains unless a new asset is selected.
        </p>
        <h3>Copy an existing approved image</h3>
        <ApprovedMediaPicker
          variant
          onSelect={(sourceProductId, sourceVariantId) => {
            setValue('sourceProductId', sourceProductId, {
              shouldValidate: true,
            });
            setValue('sourceVariantId', sourceVariantId ?? '', {
              shouldValidate: true,
            });
            setValue('approvedMediaAssetId', '');
          }}
        />
        <div className="product-form-grid">
          <label>
            Selected source product ID{' '}
            <Input readOnly {...register('sourceProductId')} />
          </label>
          <label>
            Selected source variant ID (optional){' '}
            <Input readOnly {...register('sourceVariantId')} />
          </label>
        </div>
        <p className="catalog-note">
          The backend validates existing approved media. No arbitrary URL or
          upload is accepted. The current image stays unchanged when both fields
          are blank.
        </p>
        {record?.image && (
          <img
            className="product-thumb"
            src={record.image.url}
            alt={record.image.altText}
          />
        )}
      </fieldset>
      {!record && (
        <p className="catalog-note">
          New variants start inactive. The backend initializes zero stock;
          inventory adjustments arrive in C5.
        </p>
      )}
      {error && (
        <p role="alert" className="catalog-error">
          {error}
        </p>
      )}
      <div className="catalog-form-actions">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={pending || saved?.status === 'pending'}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          busy={pending || saved?.status === 'pending'}
          busyLabel={record ? 'Saving…' : 'Creating…'}
          disabled={
            pending || (typeof navigator !== 'undefined' && !navigator.onLine)
          }
        >
          {record ? 'Save variant' : 'Create variant'}
        </Button>
      </div>
    </form>
  );
}
