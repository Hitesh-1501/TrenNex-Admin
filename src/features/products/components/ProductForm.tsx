import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/forms/fields';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { listCategories } from '@/features/categories';
import { listBrands } from '@/features/brands';
import { useCatalogView } from '@/features/catalog-view';
import { useProductReferences } from '../hooks/useProductReferences';
import { ApprovedMediaPicker } from './ApprovedMediaPicker';
import { ApprovedAssetPicker } from '@/features/media';
import { useAuthorization, type AdminSession } from '@/features/authorization';
import {
  CatalogFailure,
  catalogKey,
  catalogMessage,
  catalogOwner,
  type ProductDetail,
} from '@/lib/catalog/catalog';
import {
  productFormSchema,
  type ProductFormValues,
} from '../schemas/product-form.schema';
import { buildProductPatch } from '../utils/product-form';
import type { SaveProduct } from '../services/products.service';

export function ProductForm({
  record,
  session,
  pending,
  onSave,
  onCancel,
}: {
  record: ProductDetail | null;
  session: AdminSession;
  pending: boolean;
  onSave: (request: SaveProduct) => Promise<void>;
  onCancel: () => void;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const owner = catalogOwner(session);
  const saved =
    attempts.productSave?.owner === owner ? attempts.productSave : null;
  const savedRequest = saved?.request as SaveProduct | undefined;
  const { failClosed } = useAuthorization();
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: savedRequest?.patch.name ?? record?.name ?? '',
      productType:
        savedRequest?.patch.productType ?? record?.productType ?? 'VARIABLE',
      simpleSku:
        savedRequest?.patch.simpleVariant?.sku ??
        record?.simpleVariant?.sku ??
        '',
      simplePrice: String(
        (savedRequest?.patch.simpleVariant?.priceMinor ??
          record?.simpleVariant?.priceMinor ??
          0) / 100 || '',
      ),
      simpleMrp: String(
        (savedRequest?.patch.simpleVariant?.mrpMinor ??
          record?.simpleVariant?.mrpMinor ??
          0) / 100 || '',
      ),
      shortDescription:
        savedRequest?.patch.shortDescription ?? record?.shortDescription ?? '',
      description: savedRequest?.patch.description ?? record?.description ?? '',
      categoryId: savedRequest?.patch.categoryId ?? record?.categoryId ?? '',
      brandId: savedRequest?.patch.brandId ?? record?.brandId ?? '',
      tagsText:
        savedRequest?.patch.tags?.join(', ') ?? record?.tags.join(', ') ?? '',
      specificationsText: savedRequest?.patch.specifications
        ? Object.entries(savedRequest.patch.specifications)
            .map(([key, value]) => `${key}: ${value}`)
            .join('\n')
        : Object.entries(record?.specifications ?? {})
            .map(([key, value]) => `${key}: ${value}`)
            .join('\n'),
      shippingInformation:
        savedRequest?.patch.shippingInformation ??
        record?.shippingInformation ??
        '',
      warrantyInformation:
        savedRequest?.patch.warrantyInformation ??
        record?.warrantyInformation ??
        '',
      returnPolicy:
        savedRequest?.patch.returnPolicy ?? record?.returnPolicy ?? '',
      featured: savedRequest?.patch.featured ?? record?.featured ?? false,
      newArrival: savedRequest?.patch.newArrival ?? record?.newArrival ?? false,
      sortOrder: savedRequest?.patch.sortOrder ?? record?.sortOrder ?? 0,
      sourceProductId:
        savedRequest?.patch.approvedMediaRef?.sourceProductId ?? '',
      approvedMediaAssetIds: savedRequest?.patch.approvedMediaAssetIds ?? [],
    },
  });
  const selectedAssetIds =
    useWatch({ control, name: 'approvedMediaAssetIds' }) ?? [];
  const productType = useWatch({ control, name: 'productType' });
  const categories = useInfiniteQuery({
    queryKey: catalogKey(session, STAGING_PROJECT_ID, 'categories', [
      'product-selector',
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
  const brands = useInfiniteQuery({
    queryKey: catalogKey(session, STAGING_PROJECT_ID, 'brands', [
      'product-selector',
    ]),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listBrands(
        { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useEffect(() => {
    for (const result of [categories.error, brands.error])
      if (
        result instanceof CatalogFailure &&
        (result.kind === 'denied' || result.kind === 'expired')
      )
        failClosed(result.kind);
  }, [categories.error, brands.error, failClosed]);
  const categoryItems =
    categories.data?.pages.flatMap((page) => page.result.items) ?? [];
  const brandItems =
    brands.data?.pages.flatMap((page) => page.result.items) ?? [];
  const references = useProductReferences(
    record?.categoryId ? [record.categoryId] : [],
    record?.brandId ? [record.brandId] : [],
  );
  const currentCategory = references.data?.result.categories.find(
    (item) => item.id === record?.categoryId,
  );
  const currentBrand = references.data?.result.brands.find(
    (item) => item.id === record?.brandId,
  );
  const submit = handleSubmit(async (values) => {
    let patch;
    try {
      patch = buildProductPatch(values, record);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Review product fields.',
      );
      return;
    }
    if (record && Object.keys(patch).length === 0) {
      setError('No changes to save.');
      return;
    }
    const signature = JSON.stringify({
      id: record?.id,
      revision: record?.revision,
      patch,
    });
    if (saved && saved.signature !== signature) {
      setError(
        'Retry the unconfirmed request with its original details before starting a different change.',
      );
      return;
    }
    if (pending || saved?.status === 'pending') return;
    const request: SaveProduct = saved
      ? savedRequest!
      : {
          ...(record
            ? { productId: record.id, expectedRevision: record.revision }
            : {}),
          operationId: crypto.randomUUID(),
          patch,
        };
    recordAttempt('productSave', {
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
      settleAttempt('productSave', request.operationId, null);
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(
        'productSave',
        request.operationId,
        uncertain ? 'uncertain' : null,
      );
      setError(catalogMessage(failure));
    }
  });
  return (
    <form
      className="catalog-form product-form"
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
      <section className="product-form-section">
        <h2>Identity</h2>
        <label>
          Product type{' '}
          <select className="field" {...register('productType')}>
            {record ? (
              <option value={record.productType ?? 'VARIABLE'}>
                {record.productType === 'SIMPLE'
                  ? 'Simple product'
                  : 'Variable product'}
              </option>
            ) : (
              <>
                <option value="SIMPLE">Simple product</option>
                <option value="VARIABLE">Variable product</option>
              </>
            )}
          </select>
        </label>
        <p className="catalog-note">
          Product type is fixed after creation to preserve existing variants and
          inventory.
        </p>
        {productType === 'SIMPLE' && (
          <div className="product-form-grid">
            <label>
              SKU{' '}
              <Input
                {...register('simpleSku')}
                aria-invalid={Boolean(errors.simpleSku)}
              />
            </label>
            <label>
              Selling price (₹){' '}
              <Input
                inputMode="decimal"
                {...register('simplePrice')}
                aria-invalid={Boolean(errors.simplePrice)}
              />
            </label>
            <label>
              MRP (₹){' '}
              <Input
                inputMode="decimal"
                {...register('simpleMrp')}
                aria-invalid={Boolean(errors.simpleMrp)}
              />
            </label>
            {(errors.simpleSku || errors.simplePrice || errors.simpleMrp) && (
              <p role="alert" className="field-error">
                Enter a valid SKU, selling price and MRP.
              </p>
            )}
          </div>
        )}
        <label>
          Name{' '}
          <Input {...register('name')} aria-invalid={Boolean(errors.name)} />
        </label>
        {errors.name && (
          <span role="alert" className="field-error">
            {errors.name.message}
          </span>
        )}
        <div className="product-form-grid">
          <label>
            Category{' '}
            <select className="field" {...register('categoryId')}>
              <option value="">Not selected</option>
              {record?.categoryId &&
                !categoryItems.some(
                  (item) => item.id === record.categoryId,
                ) && (
                  <option value={record.categoryId}>
                    {currentCategory?.name ??
                      `Current category (${record.categoryId})`}
                  </option>
                )}
              {categoryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.active ? '' : ' · inactive'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Brand{' '}
            <select className="field" {...register('brandId')}>
              <option value="">Not selected</option>
              {record?.brandId &&
                !brandItems.some((item) => item.id === record.brandId) && (
                  <option value={record.brandId}>
                    {currentBrand?.name ?? `Current brand (${record.brandId})`}
                  </option>
                )}
              {brandItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.active ? '' : ' · inactive'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="catalog-note">
          References are optional for drafts. Existing selected references
          remain if unchanged. Active products require the backend's active root
          category and brand rules.
        </p>
        {categories.hasNextPage && (
          <Button
            variant="secondary"
            disabled={categories.isFetchingNextPage}
            onClick={() => void categories.fetchNextPage()}
          >
            More categories
          </Button>
        )}
        {brands.hasNextPage && (
          <Button
            variant="secondary"
            disabled={brands.isFetchingNextPage}
            onClick={() => void brands.fetchNextPage()}
          >
            More brands
          </Button>
        )}
        {(categories.isError || brands.isError) && (
          <p role="alert" className="catalog-error">
            Some selector choices are unavailable. Retry after refreshing.
          </p>
        )}
      </section>
      <section className="product-form-section">
        <h2>Descriptions</h2>
        <label>
          Short description{' '}
          <Textarea
            rows={2}
            {...register('shortDescription')}
            aria-invalid={Boolean(errors.shortDescription)}
          />
        </label>
        <label>
          Detailed description{' '}
          <Textarea
            rows={5}
            {...register('description')}
            aria-invalid={Boolean(errors.description)}
          />
        </label>
        {(errors.shortDescription || errors.description) && (
          <p role="alert" className="field-error">
            Review description lengths.
          </p>
        )}
        <p className="catalog-note">Empty text clears a description on save.</p>
      </section>
      <section className="product-form-section">
        <h2>Attributes</h2>
        <label>
          Tags, comma separated <Input {...register('tagsText')} />
        </label>
        <label>
          Specifications, one “Name: value” per line{' '}
          <Textarea rows={4} {...register('specificationsText')} />
        </label>
        <label>
          Sort order{' '}
          <Input
            type="number"
            min="0"
            max="1000000"
            {...register('sortOrder', { valueAsNumber: true })}
          />
        </label>
        <div className="product-form-grid">
          <label className="catalog-check">
            <input type="checkbox" {...register('featured')} /> Featured
          </label>
          <label className="catalog-check">
            <input type="checkbox" {...register('newArrival')} /> New arrival
          </label>
        </div>
      </section>
      <section className="product-form-section">
        <h2>Fulfilment information</h2>
        <label>
          Shipping information{' '}
          <Textarea rows={2} {...register('shippingInformation')} />
        </label>
        <label>
          Warranty information{' '}
          <Textarea rows={2} {...register('warrantyInformation')} />
        </label>
        <label>
          Return policy <Textarea rows={2} {...register('returnPolicy')} />
        </label>
      </section>
      <section className="product-form-section">
        <h2>Approved media library</h2>
        <p className="catalog-note">
          Select up to 20 images. The first becomes the thumbnail. Current
          images stay unchanged until a new selection is saved.
        </p>
        <ApprovedAssetPicker
          selectedIds={selectedAssetIds}
          onSelect={(assetId) => {
            if (selectedAssetIds.length >= 20) return;
            setValue('approvedMediaAssetIds', [...selectedAssetIds, assetId], {
              shouldValidate: true,
            });
            setValue('sourceProductId', '');
          }}
        />
        {selectedAssetIds.length > 0 && (
          <ul className="catalog-media-options">
            {selectedAssetIds.map((id, index) => (
              <li key={id}>
                {index === 0 ? 'Thumbnail' : 'Gallery'} · {id}{' '}
                <Button
                  variant="secondary"
                  onClick={() =>
                    setValue(
                      'approvedMediaAssetIds',
                      selectedAssetIds.filter((item) => item !== id),
                      { shouldValidate: true },
                    )
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        <h3>Copy from existing product</h3>
        <ApprovedMediaPicker
          variant={false}
          onSelect={(sourceProductId) => {
            setValue('sourceProductId', sourceProductId, {
              shouldValidate: true,
            });
            setValue('approvedMediaAssetIds', []);
          }}
        />
        <label>
          Selected source product ID{' '}
          <Input
            {...register('sourceProductId')}
            readOnly
            aria-invalid={Boolean(errors.sourceProductId)}
          />
        </label>
        <p className="catalog-note">
          Choose an existing approved image above. The backend validates the
          source again before saving.
        </p>
        {record?.thumbnail && (
          <img
            className="product-detail-image"
            src={record.thumbnail.url}
            alt={record.thumbnail.altText}
          />
        )}
      </section>
      {error && (
        <p role="alert" className="catalog-error">
          {error}
        </p>
      )}
      <div className="catalog-form-actions">
        <Button
          variant="secondary"
          onClick={onCancel}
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
          {record ? 'Save changes' : 'Create draft'}
        </Button>
      </div>
    </form>
  );
}
