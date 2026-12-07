import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/forms/fields';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuthorization, type AdminSession } from '@/features/authorization';
import {
  catalogKey,
  catalogMessage,
  CatalogFailure,
  catalogOwner,
  type Category,
} from '@/lib/catalog/catalog';
import {
  categoryFormSchema,
  type CategoryFormValues,
} from '../schemas/category-form.schema';
import {
  listCategories,
  type SaveCategory,
} from '../services/categories.service';
import { useCatalogView } from '@/features/catalog-view';
import { ApprovedAssetPicker } from '@/features/media';

export function CategoryForm({
  record,
  session,
  pending,
  onSave,
  onClose,
}: {
  record: Category | null;
  session: AdminSession;
  pending: boolean;
  onSave: (request: SaveCategory) => Promise<void>;
  onClose: () => void;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const owner = catalogOwner(session);
  const savedAttempt =
    attempts.categorySave?.owner === owner ? attempts.categorySave : null;
  const savedRequest = savedAttempt?.request as SaveCategory | undefined;
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: savedRequest?.patch.name ?? record?.name ?? '',
      description: savedRequest?.patch.description ?? record?.description ?? '',
      sortOrder: savedRequest?.patch.sortOrder ?? record?.sortOrder ?? 0,
      parentId: savedRequest?.patch.parentId ?? '',
      iconSourceCategoryId: savedRequest?.patch.iconSourceCategoryId ?? '',
      iconMediaAssetId: savedRequest?.patch.iconMediaAssetId ?? '',
    },
  });
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const { failClosed } = useAuthorization();
  const [clearDescription, setClearDescription] = useState(
    savedRequest?.patch.description === '' && Boolean(record),
  );
  const roots = useInfiniteQuery({
    queryKey: catalogKey(session, STAGING_PROJECT_ID, 'categories', [
      'root-picker',
    ]),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listCategories(
        {
          parentId: null,
          limit: 25,
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  const icons = useInfiniteQuery({
    queryKey: catalogKey(session, STAGING_PROJECT_ID, 'categories', [
      'icon-picker',
    ]),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listCategories(
        { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  const choices = roots.data?.pages.flatMap((page) => page.result.items) ?? [];
  const iconChoices =
    icons.data?.pages.flatMap((page) => page.result.items) ?? [];
  const iconSourceCategoryId = useWatch({
    control,
    name: 'iconSourceCategoryId',
  });
  const selectedIconSource = iconChoices.find(
    (choice) => choice.id === iconSourceCategoryId,
  );
  useEffect(() => {
    if (
      roots.error instanceof CatalogFailure &&
      (roots.error.kind === 'denied' || roots.error.kind === 'expired')
    )
      failClosed(roots.error.kind);
  }, [roots.error, failClosed]);
  useEffect(() => {
    if (
      icons.error instanceof CatalogFailure &&
      (icons.error.kind === 'denied' || icons.error.kind === 'expired')
    )
      failClosed(icons.error.kind);
  }, [icons.error, failClosed]);
  const submit = handleSubmit(async (values) => {
    const patch = {
      name: values.name,
      sortOrder: values.sortOrder,
      ...(clearDescription || values.description !== (record?.description ?? '')
        ? { description: clearDescription ? '' : values.description }
        : {}),
      ...(!record ? { parentId: values.parentId || null } : {}),
      ...(values.iconMediaAssetId
        ? { iconMediaAssetId: values.iconMediaAssetId }
        : {}),
      ...(!values.iconMediaAssetId && values.iconSourceCategoryId
        ? { iconSourceCategoryId: values.iconSourceCategoryId }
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
            ? { categoryId: record.id, expectedRevision: record.revision }
            : {}),
          operationId: crypto.randomUUID(),
          patch,
        };
    recordAttempt('categorySave', {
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
      settleAttempt('categorySave', request.operationId, null);
      onClose();
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(
        'categorySave',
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
      {!record ? (
        <label>
          Parent category{' '}
          <select className="field" {...register('parentId')}>
            <option value="">Root category</option>
            {choices
              .filter((choice) => choice.level === 0)
              .map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.name}
                </option>
              ))}
          </select>
        </label>
      ) : (
        <p className="catalog-note">
          Parent: {record.parentId ?? 'Root'}. Parent moves are unavailable.
        </p>
      )}
      <fieldset className="variant-attributes">
        <legend>Approved media library icon</legend>
        <ApprovedAssetPicker
          onSelect={(assetId) => {
            setValue('iconMediaAssetId', assetId, { shouldValidate: true });
            setValue('iconSourceCategoryId', '');
          }}
        />
        <label>
          Selected media asset ID{' '}
          <Input readOnly {...register('iconMediaAssetId')} />
        </label>
      </fieldset>
      <label>
        Copy approved icon from{' '}
        <select
          className="field"
          {...register('iconSourceCategoryId', {
            onChange: () => setValue('iconMediaAssetId', ''),
          })}
        >
          <option value="">Do not copy an icon</option>
          {iconChoices
            .filter((choice) => choice.id !== record?.id && choice.icon)
            .map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
        </select>
      </label>
      {record?.icon && (
        <p className="catalog-icon-preview">
          <img
            className="catalog-icon"
            src={record.icon.url}
            alt={record.icon.altText ?? `${record.name} icon`}
          />{' '}
          Current icon stays unless a source is selected.
        </p>
      )}
      {selectedIconSource?.icon && (
        <p className="catalog-icon-preview">
          <img
            className="catalog-icon"
            src={selectedIconSource.icon.url}
            alt={
              selectedIconSource.icon.altText ??
              `${selectedIconSource.name} icon`
            }
          />{' '}
          Icon to copy from {selectedIconSource.name}.
        </p>
      )}
      <p className="catalog-note">
        Only categories with approved icon metadata are offered. The backend
        verifies the source again. New uploads arrive in C5.
      </p>
      {roots.isError && (
        <p role="alert" className="catalog-error">
          {catalogMessage(roots.error)} Root choices unavailable.
        </p>
      )}
      {icons.isError && (
        <p role="alert" className="catalog-error">
          {catalogMessage(icons.error)} Icon choices unavailable.
        </p>
      )}
      {icons.hasNextPage && (
        <Button
          variant="secondary"
          onClick={() => void icons.fetchNextPage()}
          disabled={icons.isFetchingNextPage}
        >
          {icons.isFetchingNextPage ? 'Loading…' : 'Load more icon sources'}
        </Button>
      )}
      {roots.hasNextPage && (
        <Button
          variant="secondary"
          onClick={() => void roots.fetchNextPage()}
          disabled={roots.isFetchingNextPage}
        >
          {roots.isFetchingNextPage ? 'Loading…' : 'Load more root categories'}
        </Button>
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
        New categories start inactive. Active subcategories are not supported.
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
          {record ? 'Save changes' : 'Create category'}
        </Button>
      </div>
    </form>
  );
}
