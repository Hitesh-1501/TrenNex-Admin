import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import { useCatalogView } from '@/features/catalog-view';
import type { AdminSession } from '@/features/authorization';
import {
  CatalogFailure,
  catalogMessage,
  catalogOwner,
  type ProductDetail,
} from '@/lib/catalog/catalog';
import type { ProductTransition } from '../../services/products.service';
import { publicationReadiness } from '../utils/readiness';
import { useProductReadiness } from '../hooks/useProductReadiness';

const readinessLabels: Record<string, string> = {
  DRAFT_STATUS: 'Product is still a draft',
  PRODUCT_NAME: 'Product name',
  SHORT_DESCRIPTION: 'Short description',
  DESCRIPTION: 'Detailed description',
  SHIPPING: 'Shipping information',
  RETURNS: 'Return policy',
  ACTIVE_ROOT_CATEGORY: 'Active root category',
  ACTIVE_BRAND: 'Active brand',
  APPROVED_PRODUCT_MEDIA: 'Approved product image',
  ACTIVE_VARIANT: 'Required active variant',
  VARIANT_PRICING: 'Valid active variant prices',
  INVENTORY_CONSISTENCY: 'Consistent inventory records',
  VARIANT_LIMIT: 'Supported variant count',
};

export function ProductLifecycle({
  product,
  session,
  pending,
  onPublish,
  onArchive,
  onConfirmed,
}: {
  product: ProductDetail;
  session: AdminSession;
  pending: boolean;
  onPublish: (request: ProductTransition) => Promise<void>;
  onArchive: (request: ProductTransition) => Promise<void>;
  onConfirmed: (message: string) => void;
}) {
  const { attempts, recordAttempt, settleAttempt } = useCatalogView();
  const owner = catalogOwner(session);
  const publishAttempt =
    attempts.productPublish?.owner === owner &&
    (attempts.productPublish.request as ProductTransition).productId ===
      product.id
      ? attempts.productPublish
      : null;
  const archiveAttempt =
    attempts.productArchive?.owner === owner &&
    (attempts.productArchive.request as ProductTransition).productId ===
      product.id
      ? attempts.productArchive
      : null;
  const [action, setAction] = useState<'publish' | 'archive' | null>(null);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const readiness = publicationReadiness(product);
  const serverReadiness = useProductReadiness(
    product.id,
    product.revision,
    product.status,
    session,
  );
  const verified =
    serverReadiness.data?.result.revision === product.revision &&
    serverReadiness.data.result.productId === product.id;
  const serverReady = verified && serverReadiness.data?.result.ready;
  const blocked = (
    [
      'productSave',
      'variantSave',
      'variantActive',
      'productPublish',
      'productArchive',
    ] as const
  ).some((slot) => attempts[slot]?.owner === owner);
  const submit = async (kind: 'publish' | 'archive') => {
    const slot = kind === 'publish' ? 'productPublish' : 'productArchive';
    const saved = kind === 'publish' ? publishAttempt : archiveAttempt;
    if (blocked && !saved) {
      setError('Resolve the previous catalog operation first.');
      return;
    }
    if (submitting.current || pending || saved?.status === 'pending') return;
    const request: ProductTransition = saved
      ? (saved.request as ProductTransition)
      : {
          productId: product.id,
          expectedRevision: product.revision,
          operationId: crypto.randomUUID(),
        };
    if (saved && saved.signature !== JSON.stringify(request)) {
      setError('Retry the original unconfirmed action first.');
      return;
    }
    submitting.current = true;
    recordAttempt(slot, {
      owner,
      signature: JSON.stringify(request),
      operationId: request.operationId,
      request,
      record: product,
      status: 'pending',
    });
    setError('');
    try {
      if (kind === 'publish') await onPublish(request);
      else await onArchive(request);
      settleAttempt(slot, request.operationId, null);
      setAction(null);
      onConfirmed(
        kind === 'publish'
          ? 'Product published by the trusted backend.'
          : 'Product archived by the trusted backend.',
      );
    } catch (failure) {
      const uncertain =
        !(failure instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response'].includes(failure.kind);
      settleAttempt(slot, request.operationId, uncertain ? 'uncertain' : null);
      setError(catalogMessage(failure));
    } finally {
      submitting.current = false;
    }
  };
  return (
    <section
      className="surface product-lifecycle"
      aria-label="Product publication and archival"
    >
      <h2>Publication readiness</h2>
      <p className="catalog-note">
        {product.productType === 'SIMPLE'
          ? 'The default active variant and inventory are created with the draft.'
          : 'Create and activate at least one variant before publication.'}
      </p>
      <ul className="readiness-list">
        {readiness.known.map((item) => (
          <li key={item.label}>
            <span aria-label={item.ready ? 'Present' : 'Missing'}>
              {item.ready ? '✓' : '○'}
            </span>{' '}
            {item.label}
          </li>
        ))}
      </ul>
      <p className="catalog-note">Requires trusted backend validation:</p>
      <ul className="readiness-list">
        {readiness.server.map((item) => (
          <li key={item}>? {item}</li>
        ))}
      </ul>
      <p className="catalog-note">
        A partial variant page cannot prove publication readiness. Zero stock
        alone does not block publication; the backend may publish as out of
        stock.
      </p>
      {product.status === 'DRAFT' && (
        <div className="catalog-readiness-check" aria-live="polite">
          <h3>Trusted readiness check</h3>
          {serverReadiness.isFetching && (
            <p role="status">
              <span className="button-spinner" aria-hidden="true" />
              Checking publication requirements…
            </p>
          )}
          {serverReadiness.isError && (
            <p role="alert">
              Readiness check unavailable. Refresh before publishing.
            </p>
          )}
          {verified && serverReadiness.data && (
            <ul className="readiness-list">
              {serverReadiness.data.result.checks.map((check) => (
                <li key={check.code}>
                  {check.status === 'SATISFIED' ? '✓' : '○'}{' '}
                  {readinessLabels[check.code]} —{' '}
                  {check.status === 'SATISFIED'
                    ? 'satisfied'
                    : 'needs attention'}
                </li>
              ))}
            </ul>
          )}
          {verified && serverReady && (
            <p role="status">
              The current revision passed the advisory readiness check.
              Publication is verified again transactionally.
            </p>
          )}
          {!verified &&
            !serverReadiness.isFetching &&
            !serverReadiness.isError && (
              <p className="catalog-note">
                Awaiting a current trusted readiness result.
              </p>
            )}
        </div>
      )}
      {publishAttempt && (
        <CatalogRecoveryNotice
          label="Product publication"
          status={publishAttempt.status}
          onResume={() => setAction('publish')}
        />
      )}
      {archiveAttempt && (
        <CatalogRecoveryNotice
          label="Product archival"
          status={archiveAttempt.status}
          onResume={() => setAction('archive')}
        />
      )}
      {product.status === 'DRAFT' && (
        <Button
          disabled={!serverReady || blocked || pending}
          onClick={() => setAction('publish')}
        >
          Publish product
        </Button>
      )}
      {product.status !== 'ARCHIVED' && (
        <Button
          variant="destructive"
          disabled={blocked || pending}
          onClick={() => setAction('archive')}
        >
          Archive product
        </Button>
      )}
      {product.status === 'ARCHIVED' && (
        <p className="catalog-note">
          Archival is terminal. This product cannot be edited or republished.
        </p>
      )}
      {action && (
        <CatalogDialog
          open
          busy={
            pending ||
            publishAttempt?.status === 'pending' ||
            archiveAttempt?.status === 'pending'
          }
          onOpenChange={(open) => {
            if (!open && !pending) setAction(null);
          }}
          title={action === 'publish' ? 'Publish product' : 'Archive product'}
          description={
            action === 'publish'
              ? 'Successful publication makes this product eligible for customer discovery. The backend checks every prerequisite.'
              : 'Archival removes this product from customer discovery and is terminal. Active banner or curated references may block it.'
          }
        >
          {error && (
            <p role="alert" className="catalog-error">
              {error}
            </p>
          )}
          <div className="catalog-form-actions">
            <Button
              variant="secondary"
              disabled={
                pending ||
                publishAttempt?.status === 'pending' ||
                archiveAttempt?.status === 'pending'
              }
              onClick={() => setAction(null)}
            >
              Cancel
            </Button>
            <Button
              variant={action === 'archive' ? 'destructive' : 'primary'}
              busy={
                pending ||
                publishAttempt?.status === 'pending' ||
                archiveAttempt?.status === 'pending'
              }
              busyLabel={action === 'publish' ? 'Publishing…' : 'Archiving…'}
              disabled={
                pending ||
                (typeof navigator !== 'undefined' && !navigator.onLine)
              }
              onClick={() => void submit(action)}
            >
              {action === 'publish'
                ? 'Confirm publication'
                : 'Confirm archival'}
            </Button>
          </div>
        </CatalogDialog>
      )}
    </section>
  );
}
