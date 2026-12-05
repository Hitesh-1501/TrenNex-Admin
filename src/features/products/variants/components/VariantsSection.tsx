import { useState } from 'react';
import { ImageOff, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import {
  CatalogErrorState,
  CatalogStatus,
} from '@/components/catalog/CatalogStates';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import { useCatalogView } from '@/features/catalog-view';
import {
  CatalogFailure,
  catalogMessage,
  catalogOwner,
  type ProductDetail,
  type VariantSummary,
} from '@/lib/catalog/catalog';
import { productPrice } from '../../utils/product';
import { useVariant, useVariants } from '../hooks/useVariants';
import { VariantForm } from './VariantForm';
import type { SetVariantActive } from '../services/variants.service';

function VariantEditor({
  productId,
  variantId,
  session,
  pending,
  readOnly,
  onSave,
  onClose,
}: {
  productId: string;
  variantId: string | null;
  session: NonNullable<ReturnType<typeof useVariants>['session']>;
  pending: boolean;
  readOnly?: boolean;
  onSave: React.ComponentProps<typeof VariantForm>['onSave'];
  onClose: () => void;
}) {
  const query = useVariant(productId, variantId);
  if (variantId && query.isFetching && !query.data)
    return <p role="status">Loading variant detail…</p>;
  if (variantId && query.isError && !query.data)
    return (
      <CatalogErrorState
        error={query.error}
        retry={() => void query.refetch()}
      />
    );
  const record = query.data?.result.variant ?? null;
  if (readOnly && record)
    return (
      <div className="catalog-form">
        <p>
          <strong>{record.name}</strong> · {record.sku}
        </p>
        <p>
          Price {productPrice(record.priceMinor)} · MRP{' '}
          {productPrice(record.mrpMinor)}
        </p>
        <p>
          Attributes:{' '}
          {Object.entries(record.attributes)
            .map(([key, value]) => `${key}: ${value}`)
            .join(' · ') || 'None'}
        </p>
        {record.image ? (
          <img
            className="product-detail-image"
            src={record.image.url}
            alt={record.image.altText}
          />
        ) : (
          <p>No approved image.</p>
        )}
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    );
  return (
    <VariantForm
      key={variantId ?? 'new'}
      productId={productId}
      record={record}
      session={session}
      pending={pending}
      onSave={onSave}
      onClose={onClose}
    />
  );
}

export function VariantsSection({
  product,
  onChanged,
}: {
  product: ProductDetail;
  onChanged: (productRevision: number) => void;
}) {
  const {
    variantViews,
    setVariantViews,
    attempts,
    recordAttempt,
    settleAttempt,
  } = useCatalogView();
  const view = variantViews[product.id] ?? {
    active: 'all' as const,
    cursors: [''],
    page: 0,
  };
  const [editing, setEditing] = useState<'new' | string | null>(null);
  const [lifecycle, setLifecycle] = useState<VariantSummary | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const variants = useVariants(
    product.id,
    view.active,
    view.cursors[view.page] ?? '',
  );
  const owner = variants.session ? catalogOwner(variants.session) : null;
  const saveAttempt =
    owner &&
    attempts.variantSave?.owner === owner &&
    (attempts.variantSave.request as { productId?: string }).productId ===
      product.id
      ? attempts.variantSave
      : null;
  const activeAttempt =
    owner &&
    attempts.variantActive?.owner === owner &&
    (attempts.variantActive.request as { productId?: string }).productId ===
      product.id
      ? attempts.variantActive
      : null;
  const blocked = Boolean(
    owner &&
    (
      [
        'productSave',
        'productPublish',
        'productArchive',
        'variantSave',
        'variantActive',
      ] as const
    ).some((slot) => attempts[slot]?.owner === owner),
  );
  const data = variants.query.data?.result;
  const changeView = (next: typeof view) =>
    setVariantViews((current) => ({ ...current, [product.id]: next }));
  const archived = product.status === 'ARCHIVED';
  const submitActive = async (request: SetVariantActive) => {
    if (blocked && !activeAttempt) {
      setError('Resolve the previous catalog operation first.');
      return;
    }
    const signature = JSON.stringify(request);
    if (
      activeAttempt &&
      activeAttempt.signature !==
        JSON.stringify({ ...request, operationId: activeAttempt.operationId })
    ) {
      setError('Retry the previous unconfirmed variant action first.');
      return;
    }
    if (
      activeAttempt?.status === 'pending' ||
      variants.activeMutation.isPending
    )
      return;
    recordAttempt('variantActive', {
      owner: owner!,
      signature,
      operationId: request.operationId,
      request,
      record: lifecycle,
      status: 'pending',
    });
    setError('');
    try {
      const confirmed = await variants.activeMutation.mutateAsync(request);
      settleAttempt('variantActive', request.operationId, null);
      setLifecycle(null);
      setNotice(
        `Variant ${request.active ? 'activated' : 'deactivated'} by the trusted backend.`,
      );
      onChanged(confirmed.result.productRevision);
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(
        'variantActive',
        request.operationId,
        uncertain ? 'uncertain' : null,
      );
      setError(catalogMessage(failure));
    }
  };
  return (
    <section className="surface product-variants" aria-label="Variants">
      <div className="product-section-heading">
        <div>
          <h2>Variants</h2>
          <p className="catalog-note">
            Prices and attributes are catalog metadata. Stock quantities are
            managed in C5.
          </p>
        </div>
        <div className="catalog-row-actions">
          <Button
            variant="secondary"
            disabled={variants.query.isFetching}
            onClick={() => void variants.refresh()}
          >
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </Button>
          {!archived && (
            <Button disabled={blocked} onClick={() => setEditing('new')}>
              <Plus size={16} aria-hidden="true" /> Add variant
            </Button>
          )}
        </div>
      </div>
      <div className="catalog-toolbar">
        <label>
          Status{' '}
          <select
            className="field"
            value={view.active}
            onChange={(event) =>
              changeView({
                active: event.target.value as typeof view.active,
                cursors: [''],
                page: 0,
              })
            }
          >
            <option value="all">All variants</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>
      {saveAttempt && (
        <CatalogRecoveryNotice
          label="Variant save"
          status={saveAttempt.status}
          onResume={() => setEditing(saveAttempt.record?.id ?? 'new')}
        />
      )}
      {activeAttempt && (
        <CatalogRecoveryNotice
          label="Variant status change"
          status={activeAttempt.status}
          onResume={() => setLifecycle(activeAttempt.record as VariantSummary)}
        />
      )}
      {notice && (
        <p role="status" className="catalog-notice">
          {notice}
        </p>
      )}
      {variants.query.isFetching && (
        <p role="status" className="catalog-note">
          {data ? 'Refreshing variants…' : 'Loading variants…'}
        </p>
      )}
      {variants.query.isError && !data && (
        <CatalogErrorState
          error={variants.query.error}
          retry={() => void variants.refresh()}
        />
      )}
      {variants.query.isError && data && (
        <p role="alert" className="catalog-error">
          Refresh failed. The list below is an earlier snapshot.
        </p>
      )}
      {data && (
        <>
          <div className="catalog-table-scroll">
            <table className="catalog-table variant-table">
              <thead>
                <tr>
                  <th scope="col">Variant</th>
                  <th scope="col">Attributes</th>
                  <th scope="col">Price / MRP</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sort</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small className="catalog-id">
                        {item.sku} · {item.id}
                      </small>
                      {item.image ? (
                        <img
                          className="product-thumb"
                          src={item.image.url}
                          alt={item.image.altText}
                        />
                      ) : (
                        <small className="catalog-note">
                          <ImageOff size={13} aria-hidden="true" /> No approved
                          image
                        </small>
                      )}
                    </td>
                    <td>
                      {Object.entries(item.attributes)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(' · ') || 'None'}
                    </td>
                    <td>
                      {productPrice(item.priceMinor)} /{' '}
                      {productPrice(item.mrpMinor)}
                    </td>
                    <td>
                      <CatalogStatus active={item.active} />
                    </td>
                    <td>{item.sortOrder}</td>
                    <td>
                      <div className="catalog-row-actions">
                        <Button
                          variant="secondary"
                          disabled={blocked}
                          onClick={() => setEditing(item.id)}
                        >
                          View {archived ? 'detail' : '/ edit'}
                        </Button>
                        {!archived && (
                          <Button
                            variant="secondary"
                            disabled={blocked}
                            onClick={() => setLifecycle(item)}
                          >
                            {item.active ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.items.length === 0 && (
            <p className="catalog-empty">No variants match this status.</p>
          )}
          <div className="catalog-pager">
            <Button
              variant="secondary"
              disabled={view.page === 0 || variants.query.isFetching}
              onClick={() => changeView({ ...view, page: view.page - 1 })}
            >
              Previous
            </Button>
            <span>Page {view.page + 1}</span>
            <Button
              variant="secondary"
              disabled={!data.nextCursor || variants.query.isFetching}
              onClick={() => {
                if (data.nextCursor)
                  changeView({
                    ...view,
                    page: view.page + 1,
                    cursors: [
                      ...view.cursors.slice(0, view.page + 1),
                      data.nextCursor,
                    ],
                  });
              }}
            >
              Next
            </Button>
          </div>
        </>
      )}
      {editing && (!archived || editing !== 'new') && variants.session && (
        <CatalogDialog
          open
          onOpenChange={(open) => {
            if (!open && !variants.save.isPending) setEditing(null);
          }}
          title={editing === 'new' ? 'Create variant' : 'Variant detail'}
          description={
            archived
              ? 'Archived product variants are read-only.'
              : 'The backend owns variant identity, stock and parent aggregates.'
          }
        >
          {archived ? (
            <VariantEditor
              productId={product.id}
              variantId={editing === 'new' ? null : editing}
              session={variants.session}
              pending
              readOnly
              onSave={async () => {}}
              onClose={() => setEditing(null)}
            />
          ) : (
            <VariantEditor
              productId={product.id}
              variantId={editing === 'new' ? null : editing}
              session={variants.session}
              pending={variants.save.isPending || (blocked && !saveAttempt)}
              onClose={() => setEditing(null)}
              onSave={async (request) => {
                const confirmed = await variants.save.mutateAsync(request);
                setEditing(null);
                setNotice('Variant saved by the trusted backend.');
                onChanged(confirmed.result.productRevision);
              }}
            />
          )}
        </CatalogDialog>
      )}
      {lifecycle && variants.session && (
        <CatalogDialog
          open
          onOpenChange={(open) => {
            if (!open && !variants.activeMutation.isPending) setLifecycle(null);
          }}
          title={`${lifecycle.active ? 'Deactivate' : 'Activate'} variant`}
          description="The trusted backend checks the current product and variant state before applying this change."
        >
          <p className="catalog-note">
            {lifecycle.active
              ? 'Deactivation can be blocked when this is the last active variant.'
              : 'Activation requires valid prices and a consistent server-owned inventory record. Zero stock alone does not prevent publication.'}
          </p>
          {error && (
            <p role="alert" className="catalog-error">
              {error}
            </p>
          )}
          <div className="catalog-form-actions">
            <Button variant="secondary" onClick={() => setLifecycle(null)}>
              Cancel
            </Button>
            <Button
              variant={lifecycle.active ? 'destructive' : 'primary'}
              disabled={
                variants.activeMutation.isPending ||
                (typeof navigator !== 'undefined' && !navigator.onLine)
              }
              onClick={() => {
                const request = activeAttempt
                  ? (activeAttempt.request as SetVariantActive)
                  : {
                      productId: product.id,
                      variantId: lifecycle.id,
                      expectedRevision: lifecycle.revision,
                      active: !lifecycle.active,
                      operationId: crypto.randomUUID(),
                    };
                void submitActive(request);
              }}
            >
              {lifecycle.active ? 'Confirm deactivation' : 'Confirm activation'}
            </Button>
          </div>
        </CatalogDialog>
      )}
    </section>
  );
}
