import { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/forms/fields';
import { catalogMessage, type Brand } from '@/lib/catalog/catalog';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import { useCatalogView } from '@/features/catalog-view';
import { ApprovedAssetPicker } from '@/features/media';
import type { AdminSession } from '@/features/authorization';
import {
  brandFormSchema,
  type BrandFormValues,
} from '../schemas/brand-form.schema';
import type { SaveBrand } from '../services/brands.service';

export function BrandForm({
  record,
  session,
  pending,
  onSave,
  onClose,
}: {
  record: Brand | null;
  session: AdminSession;
  pending: boolean;
  onSave: (request: SaveBrand) => Promise<void>;
  onClose: () => void;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const owner = catalogOwner(session);
  const savedAttempt =
    attempts.brandSave?.owner === owner ? attempts.brandSave : null;
  const savedRequest = savedAttempt?.request as SaveBrand | undefined;
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<BrandFormValues>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: {
      name: savedRequest?.patch.name ?? record?.name ?? '',
      description: savedRequest?.patch.description ?? record?.description ?? '',
      sortOrder: savedRequest?.patch.sortOrder ?? record?.sortOrder ?? 0,
      logoMediaAssetId: savedRequest?.patch.logoMediaAssetId ?? '',
    },
  });
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const [clearDescription, setClearDescription] = useState(
    savedRequest?.patch.description === '' && Boolean(record),
  );
  const submit = handleSubmit(async (values) => {
    const patch = {
      name: values.name,
      sortOrder: values.sortOrder,
      ...(values.logoMediaAssetId
        ? { logoMediaAssetId: values.logoMediaAssetId }
        : {}),
      ...(clearDescription || values.description !== (record?.description ?? '')
        ? { description: clearDescription ? '' : values.description }
        : {}),
    };
    const signature = JSON.stringify({
      id: record?.id,
      revision: record?.revision,
      patch,
    });
    if (savedAttempt && savedAttempt.signature !== signature) {
      setError(
        'First retry the unconfirmed request with its original details. Do not create a new operation yet.',
      );
      return;
    }
    if (pending || savedAttempt?.status === 'pending') return;
    const request = savedAttempt
      ? savedRequest!
      : {
          ...(record
            ? { brandId: record.id, expectedRevision: record.revision }
            : {}),
          operationId: crypto.randomUUID(),
          patch,
        };
    recordAttempt('brandSave', {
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
      settleAttempt('brandSave', request.operationId, null);
      onClose();
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(
        'brandSave',
        request.operationId,
        uncertain ? 'uncertain' : null,
      );
      setError(catalogMessage(failure));
    }
  });
  return (
    <form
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
      className="catalog-form"
    >
      <label>
        Name{' '}
        <Input
          autoFocus
          {...register('name')}
          aria-invalid={Boolean(errors.name)}
        />
      </label>
      {errors.name && (
        <span className="field-error" role="alert">
          {errors.name.message}
        </span>
      )}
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
      {errors.sortOrder && (
        <span className="field-error" role="alert">
          {errors.sortOrder.message}
        </span>
      )}
      <label>
        Description{' '}
        <Textarea
          rows={3}
          placeholder="Optional"
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
        />
      </label>
      <fieldset className="variant-attributes">
        <legend>Approved brand logo</legend>
        <ApprovedAssetPicker
          onSelect={(assetId) =>
            setValue('logoMediaAssetId', assetId, { shouldValidate: true })
          }
        />
        <label>
          Selected media asset ID{' '}
          <Input readOnly {...register('logoMediaAssetId')} />
        </label>
        {record?.logo && (
          <img
            className="catalog-icon"
            src={record.logo.url}
            alt={record.logo.altText ?? `${record.name} logo`}
          />
        )}
        <p className="catalog-note">
          The current logo stays unless a new asset is selected.
        </p>
      </fieldset>
      {errors.description && (
        <span className="field-error" role="alert">
          {errors.description.message}
        </span>
      )}
      {record && (
        <label className="catalog-check">
          <input
            type="checkbox"
            checked={clearDescription}
            onChange={(event) => setClearDescription(event.target.checked)}
          />{' '}
          Clear existing description
        </label>
      )}
      <p className="catalog-note">
        New brands start inactive. Activate after reviewing the saved record.
      </p>
      {error && (
        <p role="alert" className="catalog-error">
          {error}
        </p>
      )}
      <div className="catalog-form-actions">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={pending || savedAttempt?.status === 'pending'}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          busy={pending || savedAttempt?.status === 'pending'}
          busyLabel={record ? 'Saving…' : 'Creating…'}
          disabled={
            pending || (typeof navigator !== 'undefined' && !navigator.onLine)
          }
        >
          {record ? 'Save changes' : 'Create brand'}
        </Button>
      </div>
    </form>
  );
}
