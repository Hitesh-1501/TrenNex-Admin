import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import {
  CatalogErrorState,
  CatalogLoading,
  CatalogStatus,
} from '@/components/catalog/CatalogStates';
import { CatalogLifecycleDialog } from '@/features/catalog-view';
import { catalogOwner, type Brand } from '@/lib/catalog/catalog';
import { useCatalogView } from '@/features/catalog-view';
import { BrandForm } from '../components/BrandForm';
import { useBrands } from '../hooks/useBrands';

export function BrandsPage() {
  const { brands: view, setBrands: setView, attempts } = useCatalogView();
  const { active, cursors, page } = view;
  const [editing, setEditing] = useState<Brand | null | 'new'>(null);
  const [lifecycle, setLifecycle] = useState<Brand | null>(null);
  const [notice, setNotice] = useState('');
  const catalog = useBrands({
    ...(active !== 'all' ? { active: active === 'active' } : {}),
    ...(cursors[page] ? { cursor: cursors[page] } : {}),
  });
  const owner = catalog.session ? catalogOwner(catalog.session) : null;
  const saveAttempt =
    owner && attempts.brandSave?.owner === owner ? attempts.brandSave : null;
  const activeAttempt =
    owner && attempts.brandActive?.owner === owner
      ? attempts.brandActive
      : null;
  const blocked = Boolean(saveAttempt || activeAttempt);
  const data = catalog.query.data?.result;
  const reset = () => {
    setView((current) => ({ ...current, cursors: [''], page: 0 }));
  };
  return (
    <div className="page-stack catalog-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">CATALOG / STAGING</span>
          <h1>Brands</h1>
          <p>Manage brand identity and visibility in the storefront.</p>
        </div>
        <Button
          disabled={blocked || !catalog.session}
          onClick={() => setEditing('new')}
        >
          <Plus size={16} aria-hidden="true" /> Add Brand
        </Button>
      </header>
      <div className="catalog-toolbar">
        <label>
          Status{' '}
          <select
            className="field"
            value={active}
            onChange={(event) => {
              setView({
                active: event.target.value as typeof active,
                cursors: [''],
                page: 0,
              });
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <Button
          variant="secondary"
          busy={catalog.query.isFetching}
          busyLabel="Refreshing…"
          disabled={catalog.query.isFetching}
          onClick={() => void catalog.refresh()}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
      </div>
      {notice && (
        <p className="catalog-notice" role="status">
          {notice}
        </p>
      )}
      {saveAttempt && (
        <CatalogRecoveryNotice
          label="Brand save"
          status={saveAttempt.status}
          onResume={() =>
            setEditing(
              saveAttempt.record ? (saveAttempt.record as Brand) : 'new',
            )
          }
        />
      )}
      {activeAttempt && (
        <CatalogRecoveryNotice
          label="Brand status change"
          status={activeAttempt.status}
          onResume={() => setLifecycle(activeAttempt.record as Brand)}
        />
      )}
      {catalog.query.isFetching && data && (
        <p role="status" className="catalog-note">
          Refreshing brands…
        </p>
      )}
      {catalog.query.isFetching && !data && (
        <CatalogLoading label="Loading brands…" />
      )}
      {catalog.query.isError && !data && (
        <CatalogErrorState
          error={catalog.query.error}
          retry={() => void catalog.refresh()}
        />
      )}
      {catalog.query.isError && data && (
        <p role="alert" className="catalog-error">
          Refresh failed. The list below is an earlier snapshot; try Refresh
          again.
        </p>
      )}
      {data && (
        <section className="surface catalog-surface" aria-label="Brands">
          <div className="catalog-table-scroll">
            <table className="catalog-table">
              <thead>
                <tr>
                  <th scope="col">Brand</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sort order</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((brand) => (
                  <tr key={brand.id}>
                    <td>
                      <strong>{brand.name}</strong>
                      <small className="catalog-id">{brand.slug}</small>
                    </td>
                    <td>
                      <CatalogStatus active={brand.active} />
                    </td>
                    <td>{brand.sortOrder}</td>
                    <td>
                      <div className="catalog-row-actions">
                        <Button
                          variant="secondary"
                          disabled={blocked}
                          onClick={() => setEditing(brand)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={blocked}
                          onClick={() => setLifecycle(brand)}
                        >
                          {brand.active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.items.length === 0 && (
            <p className="catalog-empty">
              {active === 'all'
                ? 'No brands have been created.'
                : 'No brands match this status.'}
            </p>
          )}
          <div className="catalog-pager">
            <Button
              variant="secondary"
              busy={catalog.query.isFetching && page > 0}
              busyLabel="Loading page…"
              disabled={page === 0 || catalog.query.isFetching}
              onClick={() =>
                setView((current) => ({ ...current, page: current.page - 1 }))
              }
            >
              Previous
            </Button>
            <span>Page {page + 1}</span>
            <Button
              variant="secondary"
              busy={catalog.query.isFetching && Boolean(data.nextCursor)}
              busyLabel="Loading page…"
              disabled={!data.nextCursor || catalog.query.isFetching}
              onClick={() => {
                if (!data.nextCursor) return;
                setView((current) => ({
                  ...current,
                  cursors: [
                    ...current.cursors.slice(0, current.page + 1),
                    data.nextCursor!,
                  ],
                  page: current.page + 1,
                }));
              }}
            >
              Next
            </Button>
          </div>
        </section>
      )}
      {editing !== null && catalog.session && (
        <CatalogDialog
          open
          busy={catalog.save.isPending || saveAttempt?.status === 'pending'}
          onOpenChange={(open) => {
            if (!open && !catalog.save.isPending) setEditing(null);
          }}
          title={editing === 'new' ? 'Add brand' : 'Edit brand'}
          description="Stable identifiers are assigned by the server."
        >
          <BrandForm
            key={editing === 'new' ? 'new' : editing.id}
            record={editing === 'new' ? null : editing}
            session={catalog.session}
            pending={catalog.save.isPending}
            onClose={() => setEditing(null)}
            onSave={async (request) => {
              if (!catalog.session) throw new Error('Unauthorized');
              await catalog.save.mutateAsync(request);
              reset();
              setNotice('Brand saved by the trusted backend.');
            }}
          />
        </CatalogDialog>
      )}
      {lifecycle && catalog.session && (
        <CatalogLifecycleDialog
          key={lifecycle.id}
          open
          onOpenChange={(open) => {
            if (!open && !catalog.active.isPending) setLifecycle(null);
          }}
          entity="brand"
          record={lifecycle}
          session={catalog.session}
          name={lifecycle.name}
          active={lifecycle.active}
          pending={catalog.active.isPending}
          onConfirm={async (operationId) => {
            if (!catalog.session) throw new Error('Unauthorized');
            await catalog.active.mutateAsync({
              brandId: lifecycle.id,
              expectedRevision: lifecycle.revision,
              operationId,
              active: !lifecycle.active,
            });
            reset();
            setNotice(
              `Brand ${lifecycle.active ? 'deactivated' : 'activated'} by the trusted backend.`,
            );
          }}
        />
      )}
    </div>
  );
}
