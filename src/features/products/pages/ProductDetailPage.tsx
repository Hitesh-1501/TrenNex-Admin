import { useState } from 'react';
import { ArrowLeft, ImageOff, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  CatalogErrorState,
  CatalogLoading,
} from '@/components/catalog/CatalogStates';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import { useCatalogView } from '@/features/catalog-view';
import { catalogOwner, idSchema } from '@/lib/catalog/catalog';
import { ProductForm } from '../components/ProductForm';
import { ProductStatus } from '../components/ProductStatus';
import { useProduct } from '../hooks/useProducts';
import { useProductReferences } from '../hooks/useProductReferences';
import { productDate, productPrice } from '../utils/product';
import { VariantsSection } from '../variants/components/VariantsSection';
import { ProductLifecycle } from '../lifecycle/components/ProductLifecycle';

export function ProductDetailPage() {
  const { productId } = useParams();
  const validId =
    productId && idSchema.safeParse(productId).success ? productId : null;
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [revisionFloor, setRevisionFloor] = useState<{
    productId: string;
    revision: number;
  } | null>(null);
  const product = useProduct(validId === 'new' ? null : validId);
  const { attempts } = useCatalogView();
  const owner = product.session ? catalogOwner(product.session) : null;
  const attempt =
    owner && attempts.productSave?.owner === owner
      ? attempts.productSave
      : null;
  const relatedAttempts =
    owner &&
    (
      [
        'variantSave',
        'variantActive',
        'productPublish',
        'productArchive',
      ] as const
    )
      .map((slot) => attempts[slot])
      .filter((item) => item?.owner === owner);
  const references = useProductReferences(
    validId !== 'new' && product.query.data?.result.product.categoryId
      ? [product.query.data.result.product.categoryId]
      : [],
    validId !== 'new' && product.query.data?.result.product.brandId
      ? [product.query.data.result.product.brandId]
      : [],
  );
  if (!validId)
    return (
      <div className="page-stack">
        <h1>Product unavailable</h1>
        <p role="alert">The product identifier is invalid.</p>
        <Link to="/products">Back to products</Link>
      </div>
    );
  const creating = validId === 'new';
  const record = creating ? null : product.query.data?.result.product;
  const categoryName = references.data?.result.categories.find(
    (item) => item.id === record?.categoryId,
  )?.name;
  const brandName = references.data?.result.brands.find(
    (item) => item.id === record?.brandId,
  )?.name;
  const parentStale = Boolean(
    record &&
    revisionFloor?.productId === record.id &&
    record.revision < revisionFloor.revision,
  );
  const canEdit = record?.status !== 'ARCHIVED';
  const conflictingAttempt =
    attempt &&
    (creating ? Boolean(attempt.record) : attempt.record?.id !== validId);
  const blocked = Boolean(attempt || relatedAttempts?.length);
  return (
    <div className="page-stack catalog-page product-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/products">
            <ArrowLeft size={16} aria-hidden="true" /> Products
          </Link>
          <span className="eyebrow">CATALOG / STAGING</span>
          <h1>
            {creating
              ? 'Create product draft'
              : (record?.name ?? 'Product detail')}
          </h1>
          <p>
            {creating
              ? 'Start with a name. Additional draft information can be added later.'
              : 'Review verified product metadata and supported edit fields.'}
          </p>
        </div>
        {!creating && (
          <Button
            variant="secondary"
            busy={product.query.isFetching}
            busyLabel="Refreshing…"
            disabled={product.query.isFetching}
            onClick={() => void product.refresh()}
          >
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </Button>
        )}
      </header>
      {attempt && (
        <CatalogRecoveryNotice
          label="Product save"
          status={attempt.status}
          onResume={() => {
            if (attempt.record) navigate(`/products/${attempt.record.id}`);
            setEditing(true);
          }}
        />
      )}
      {conflictingAttempt && (
        <p role="alert" className="catalog-error">
          Resolve the previous product operation before starting another.
        </p>
      )}
      {notice && (
        <p role="status" className="catalog-notice">
          {notice}
        </p>
      )}
      {!creating && product.query.isFetching && record && (
        <p role="status" className="catalog-note">
          Refreshing product…
        </p>
      )}
      {!creating && product.query.isFetching && !record && (
        <CatalogLoading label="Loading product details" detail rows={3} />
      )}
      {!creating && product.query.isError && !record && (
        <CatalogErrorState
          error={product.query.error}
          retry={() => void product.refresh()}
        />
      )}
      {!creating && product.query.isError && record && (
        <p role="alert" className="catalog-error">
          Refresh failed. The details below are an earlier snapshot.
        </p>
      )}
      {record && (
        <section
          className="surface product-detail"
          aria-label="Product information"
        >
          <div className="product-detail-heading">
            {record.thumbnail ? (
              <img
                className="product-detail-image"
                src={record.thumbnail.url}
                alt={record.thumbnail.altText}
              />
            ) : (
              <span className="product-detail-image product-thumb-empty">
                <ImageOff size={28} aria-hidden="true" /> No approved image
              </span>
            )}
            <div>
              <ProductStatus status={record.status} />
              <h2>{record.name}</h2>
              <p className="catalog-id">
                ID {record.id} · Legacy #{record.legacyId} · Revision{' '}
                {record.revision}
              </p>
            </div>
          </div>
          <dl className="product-facts">
            <div>
              <dt>Category</dt>
              <dd>{categoryName ?? record.categoryId ?? 'Unassigned'}</dd>
            </div>
            <div>
              <dt>Brand</dt>
              <dd>{brandName ?? record.brandId ?? 'Unassigned'}</dd>
            </div>
            <div>
              <dt>Product type</dt>
              <dd>{record.productType === 'SIMPLE' ? 'Simple' : 'Variable'}</dd>
            </div>
            <div>
              <dt>From price</dt>
              <dd>{productPrice(record.minPriceMinor)}</dd>
            </div>
            <div>
              <dt>Price range high</dt>
              <dd>{productPrice(record.maxPriceMinor)}</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>
                {record.status === 'DRAFT'
                  ? 'Not published'
                  : record.availability.replaceAll('_', ' ').toLowerCase()}
              </dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{productDate(record.updatedAt)}</dd>
            </div>
          </dl>
          {record.images.length > 0 && (
            <div
              className="product-gallery"
              aria-label="Approved product images"
            >
              {record.images.map((image) => (
                <img
                  key={image.storagePath}
                  src={image.url}
                  alt={image.altText}
                />
              ))}
            </div>
          )}
          <div className="product-copy">
            <h3>Descriptions</h3>
            <p>
              <strong>Short:</strong>{' '}
              {record.shortDescription || 'Not provided'}
            </p>
            <p>{record.description || 'Detailed description not provided.'}</p>
            <h3>Merchandising</h3>
            <p>
              Featured: {record.featured ? 'Yes' : 'No'} · New arrival:{' '}
              {record.newArrival ? 'Yes' : 'No'} · Sort order:{' '}
              {record.sortOrder}
            </p>
            <p>Tags: {record.tags.length ? record.tags.join(', ') : 'None'}</p>
            <h3>Specifications</h3>
            {Object.keys(record.specifications).length ? (
              <dl>
                {Object.entries(record.specifications).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>None supplied.</p>
            )}
            <h3>Fulfilment information</h3>
            <p>Shipping: {record.shippingInformation || 'Not provided'}</p>
            <p>Warranty: {record.warrantyInformation || 'Not provided'}</p>
            <p>Returns: {record.returnPolicy || 'Not provided'}</p>
          </div>
          {canEdit && !editing && (
            <Button disabled={blocked} onClick={() => setEditing(true)}>
              Edit product metadata
            </Button>
          )}
          {!canEdit && (
            <p className="catalog-note">Archived products are read-only.</p>
          )}
        </section>
      )}
      {record && product.session && (
        <>
          {record.productType !== 'SIMPLE' ? (
            <VariantsSection
              product={record}
              onChanged={(revision) => {
                setRevisionFloor({ productId: record.id, revision });
                void product.refresh();
              }}
            />
          ) : (
            <div className="catalog-note">
              <p>
                The trusted backend manages the default variant and inventory.
                Adjust stock through the existing Inventory workflow.
              </p>
              {product.session.scopes.includes('inventory') && (
                <Link to="/inventory">
                  Open Inventory for {record.simpleVariant?.sku ?? record.name}
                </Link>
              )}
            </div>
          )}
          <ProductLifecycle
            product={record}
            session={product.session}
            pending={
              parentStale ||
              product.publish.isPending ||
              product.archive.isPending
            }
            onPublish={async (request) => {
              await product.publish.mutateAsync(request);
            }}
            onArchive={async (request) => {
              await product.archive.mutateAsync(request);
            }}
            onConfirmed={(message) => {
              setNotice(message);
              void product.refresh();
            }}
          />
        </>
      )}
      {(creating || (record && editing && canEdit)) &&
        product.session &&
        !conflictingAttempt &&
        !relatedAttempts?.length && (
          <section
            className="surface product-editor"
            aria-label={creating ? 'Create draft' : 'Edit product'}
          >
            <h2>{creating ? 'Draft information' : 'Edit metadata'}</h2>
            <p className="catalog-note">
              The backend owns identity, revision, derived price, availability
              and lifecycle. Save confirms only after a validated response.
            </p>
            <ProductForm
              key={record ? record.id : 'new'}
              record={record ?? null}
              session={product.session}
              pending={product.save.isPending}
              onCancel={() =>
                creating ? navigate('/products') : setEditing(false)
              }
              onSave={async (request) => {
                const confirmed = await product.save.mutateAsync(request);
                if (creating)
                  navigate(`/products/${confirmed.result.product.id}`);
                else {
                  setEditing(false);
                  setNotice('Product saved by the trusted backend.');
                }
              }}
            />
          </section>
        )}
    </div>
  );
}
