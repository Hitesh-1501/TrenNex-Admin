import { useCallback, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/forms/fields';
import { ApprovedAssetPicker } from '@/features/media';
import { bannerMessage } from '../utils/banner-message';
import {
  bannerFormSchema,
  type BannerFormValues,
  type ManagedBanner,
} from '../schemas/banner.schema';
import { useBannerDestinations } from '../hooks/useBanners';
import { useBannerOperation } from '../hooks/useBannerOperation';
import { defaultBannerValues, saveRequest } from '../utils/banner-form';
import { BannerPreview } from './BannerPreview';
import { CampaignPicker } from '../../shared/components/CampaignPicker';

export function BannerForm({ record }: { record: ManagedBanner | null }) {
  const navigate = useNavigate();
  const { execute, recovery, busy } = useBannerOperation();
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState(record?.image?.url ?? null);
  const showSelectedPreview = useCallback(
    (preview: { url: string; altText: string }) => setImageUrl(preview.url),
    [],
  );
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<BannerFormValues>({
    resolver: zodResolver(bannerFormSchema),
    defaultValues: defaultBannerValues(record),
  });
  const values = useWatch({ control }) as BannerFormValues;
  const targetType = values.destinationType;
  const selectable =
    targetType === 'PRODUCT' ||
    targetType === 'CATEGORY' ||
    targetType === 'BRAND'
      ? targetType
      : null;
  const destinations = useBannerDestinations(selectable);
  const targets =
    destinations.data?.pages.flatMap((page) => page.result.items) ?? [];
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const submit = handleSubmit(async (form) => {
    if (busy || recovery) return;
    setMessage('');
    try {
      const saved = await execute(
        'SAVE',
        saveRequest(form, record, crypto.randomUUID()),
      );
      setMessage('Draft saved by the trusted backend.');
      navigate(`/banners/${saved.id}`, { replace: !record });
    } catch (error) {
      setMessage(bannerMessage(error));
    }
  });
  return (
    <div className="banner-form-layout">
      <form
        className="surface catalog-form banner-form"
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
        <h2>{record ? 'Edit banner' : 'Create banner draft'}</h2>
        {record?.status === 'PUBLISHED' && (
          <p className="catalog-note">
            Changes to a published banner are checked against current media and
            destination eligibility.
          </p>
        )}
        <div className="banner-fields">
          <label>
            Title{' '}
            <Input
              {...register('title')}
              maxLength={120}
              aria-invalid={!!errors.title}
            />
          </label>
          {errors.title && (
            <p role="alert" className="field-error">
              {errors.title.message}
            </p>
          )}
          <label>
            Subtitle{' '}
            <Textarea {...register('subtitle')} maxLength={240} rows={2} />
          </label>
          <label>
            Alternative text{' '}
            <Input
              {...register('altText')}
              maxLength={240}
              aria-invalid={!!errors.altText}
            />
          </label>
          {errors.altText && (
            <p role="alert" className="field-error">
              {errors.altText.message}
            </p>
          )}
          <fieldset className="banner-media-fieldset">
            <legend>Approved banner image</legend>
            <p className="catalog-note">
              Only approved Media Library images can publish.
            </p>
            {imageUrl && (
              <img
                className="banner-selected-image"
                src={imageUrl}
                alt={values.altText || 'Selected media preview'}
              />
            )}
            {record && record.mediaAssetId && !imageUrl && (
              <p className="catalog-note">
                Preview unavailable in the loaded approved images. Load more
                images or re-select an approved image to preview it; publication
                rechecks approval.
              </p>
            )}
            <p className="catalog-id">
              {values.mediaAssetId || 'No image selected'}
            </p>
            {errors.mediaAssetId && (
              <p role="alert" className="field-error">
                Select an approved image.
              </p>
            )}
            <ApprovedAssetPicker
              scope="promotions"
              selectedIds={values.mediaAssetId ? [values.mediaAssetId] : []}
              onSelectedPreview={showSelectedPreview}
              onSelect={(assetId, preview) => {
                setValue('mediaAssetId', assetId, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                setImageUrl(preview?.url ?? null);
              }}
            />
          </fieldset>
          <label>
            Placement{' '}
            <select className="field" {...register('placement')}>
              <option value="HOME_HERO">Home hero</option>
            </select>
          </label>
          <label>
            Destination type{' '}
            <select
              className="field"
              {...register('destinationType', {
                onChange: () =>
                  setValue('destinationId', '', { shouldDirty: true }),
              })}
            >
              <option value="DISPLAY_ONLY">Display only</option>
              <option value="PRODUCT">Product</option>
              <option value="CATEGORY">Category</option>
              <option value="BRAND">Brand</option>
              <option value="PROMOTION">Promotion</option>
            </select>
          </label>
          {selectable && (
            <label>
              Destination{' '}
              <select
                className="field"
                {...register('destinationId')}
                aria-invalid={!!errors.destinationId}
              >
                <option value="">
                  Select an eligible {selectable.toLowerCase()}
                </option>
                {values.destinationId &&
                  !targets.some((item) => item.id === values.destinationId) && (
                    <option value={values.destinationId}>
                      Saved target · {values.destinationId} (not loaded or
                      unavailable)
                    </option>
                  )}
                {targets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.availability === 'LOW_STOCK' ? ' · low stock' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selectable && destinations.isPending && (
            <p role="status">Loading eligible destinations…</p>
          )}
          {selectable && destinations.isError && (
            <p role="alert">
              Destinations unavailable. The banner can remain a draft;
              publication requires a valid target.
            </p>
          )}
          {selectable && destinations.hasNextPage && (
            <Button
              variant="secondary"
              busy={destinations.isFetchingNextPage}
              onClick={() => void destinations.fetchNextPage()}
            >
              More destinations
            </Button>
          )}
          {targetType === 'PROMOTION' && (
            <CampaignPicker
              value={values.destinationId}
              onChange={(id) =>
                setValue('destinationId', id, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          )}
          {errors.destinationId && (
            <p role="alert" className="field-error">
              {errors.destinationId.message}
            </p>
          )}
          <label>
            Display order{' '}
            <Input
              type="number"
              min={0}
              max={999}
              {...register('sortOrder', { valueAsNumber: true })}
              aria-invalid={!!errors.sortOrder}
            />
          </label>
          {errors.sortOrder && (
            <p role="alert" className="field-error">
              {errors.sortOrder.message}
            </p>
          )}
          <p className="catalog-note">
            Schedule shown in {timezone}. The server evaluates UTC start
            inclusive and end exclusive.
          </p>
          <label>
            Start (optional){' '}
            <Input
              type="datetime-local"
              {...register('startLocal')}
              aria-invalid={!!errors.startLocal}
            />
          </label>
          {errors.startLocal && (
            <p role="alert" className="field-error">
              {errors.startLocal.message}
            </p>
          )}
          <label>
            End (optional){' '}
            <Input
              type="datetime-local"
              {...register('endLocal')}
              aria-invalid={!!errors.endLocal}
            />
          </label>
          {errors.endLocal && (
            <p role="alert" className="field-error">
              {errors.endLocal.message}
            </p>
          )}
        </div>
        {message && (
          <p role="alert" className="catalog-error">
            {message}
          </p>
        )}
        <div className="catalog-actions">
          <Button
            type="submit"
            busy={busy}
            disabled={Boolean(recovery) || record?.status === 'ARCHIVED'}
          >
            {record ? 'Save changes' : 'Create draft'}
          </Button>
        </div>
      </form>
      <BannerPreview values={values} imageUrl={imageUrl} />
    </div>
  );
}
