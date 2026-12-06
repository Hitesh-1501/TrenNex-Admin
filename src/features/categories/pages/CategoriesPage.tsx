import { useEffect, useState } from 'react';
import { ImageOff, Plus, RefreshCw } from 'lucide-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import {
  CatalogErrorState,
  CatalogLoading,
  CatalogStatus,
} from '@/components/catalog/CatalogStates';
import { CatalogLifecycleDialog } from '@/features/catalog-view';
import { STAGING_PROJECT_ID } from '@/config/environment';
import {
  CatalogFailure,
  catalogKey,
  catalogOwner,
  type Category,
} from '@/lib/catalog/catalog';
import { useCatalogView } from '@/features/catalog-view';
import { useAuthorization } from '@/features/authorization';
import { CategoryForm } from '../components/CategoryForm';
import { useCategories } from '../hooks/useCategories';
import { listCategories } from '../services/categories.service';

export function CategoriesPage() {
  const { failClosed } = useAuthorization();
  const {
    categories: view,
    setCategories: setView,
    attempts,
  } = useCatalogView();
  const { active, parent, cursors, page } = view;
  const [editing, setEditing] = useState<Category | null | 'new'>(null);
  const [lifecycle, setLifecycle] = useState<Category | null>(null);
  const [notice, setNotice] = useState('');
  const catalog = useCategories({
    ...(active !== 'all' ? { active: active === 'active' } : {}),
    ...(parent !== 'all'
      ? { parentId: parent === 'root' ? null : parent }
      : {}),
    ...(cursors[page] ? { cursor: cursors[page] } : {}),
  });
  const owner = catalog.session ? catalogOwner(catalog.session) : null;
  const saveAttempt =
    owner && attempts.categorySave?.owner === owner
      ? attempts.categorySave
      : null;
  const activeAttempt =
    owner && attempts.categoryActive?.owner === owner
      ? attempts.categoryActive
      : null;
  const blocked = Boolean(saveAttempt || activeAttempt);
  const roots = useInfiniteQuery({
    queryKey: catalog.session
      ? catalogKey(catalog.session, STAGING_PROJECT_ID, 'categories', [
          'root-filter',
        ])
      : ['adminCatalog', 'inactive', 'root-filter'],
    enabled: Boolean(catalog.session),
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
    getNextPageParam: (result) => result.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useEffect(() => {
    if (
      roots.error instanceof CatalogFailure &&
      (roots.error.kind === 'denied' || roots.error.kind === 'expired')
    )
      failClosed(roots.error.kind);
  }, [roots.error, failClosed]);
  const rootItems =
    roots.data?.pages.flatMap((result) => result.result.items) ?? [];
  const data = catalog.query.data?.result;
  const reset = () => {
    setView((current) => ({ ...current, cursors: [''], page: 0 }));
  };
  return (
    <div className="page-stack catalog-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">CATALOG / STAGING</span>
          <h1>Categories</h1>
          <p>Organize customer discovery with reviewed category paths.</p>
        </div>
        <Button
          disabled={blocked || !catalog.session}
          onClick={() => setEditing('new')}
        >
          <Plus size={16} aria-hidden="true" /> Add Category
        </Button>
      </header>
      <div className="catalog-toolbar">
        <label>
          Status{' '}
          <select
            className="field"
            value={active}
            onChange={(event) => {
              setView((current) => ({
                ...current,
                active: event.target.value as typeof active,
                cursors: [''],
                page: 0,
              }));
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label>
          Parent{' '}
          <select
            className="field"
            value={parent}
            onChange={(event) => {
              setView((current) => ({
                ...current,
                parent: event.target.value,
                cursors: [''],
                page: 0,
              }));
            }}
          >
            <option value="all">All categories</option>
            <option value="root">Root categories</option>
            {rootItems.map((root) => (
              <option key={root.id} value={root.id}>
                Children of {root.name}
              </option>
            ))}
          </select>
        </label>
        {roots.hasNextPage && (
          <Button
            variant="secondary"
            busy={roots.isFetchingNextPage}
            busyLabel="Loading parents…"
            disabled={roots.isFetchingNextPage}
            onClick={() => void roots.fetchNextPage()}
          >
            {roots.isFetchingNextPage ? 'Loading…' : 'More parents'}
          </Button>
        )}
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
      {roots.isError && (
        <p role="alert" className="catalog-error">
          Parent choices unavailable. Try Refresh.
        </p>
      )}
      {notice && (
        <p role="status" className="catalog-notice">
          {notice}
        </p>
      )}
      {saveAttempt && (
        <CatalogRecoveryNotice
          label="Category save"
          status={saveAttempt.status}
          onResume={() =>
            setEditing(
              saveAttempt.record ? (saveAttempt.record as Category) : 'new',
            )
          }
        />
      )}
      {activeAttempt && (
        <CatalogRecoveryNotice
          label="Category status change"
          status={activeAttempt.status}
          onResume={() => setLifecycle(activeAttempt.record as Category)}
        />
      )}
      {catalog.query.isFetching && data && (
        <p role="status" className="catalog-note">
          Refreshing categories…
        </p>
      )}
      {catalog.query.isFetching && !data && (
        <CatalogLoading label="Loading categories…" />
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
        <section className="surface catalog-surface" aria-label="Categories">
          <div className="catalog-table-scroll">
            <table className="catalog-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Icon</th>
                  <th scope="col">Parent</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sort order</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <strong>{category.name}</strong>
                      <small className="catalog-id">{category.slug}</small>
                    </td>
                    <td>
                      {category.icon ? (
                        <img
                          className="catalog-icon"
                          src={category.icon.url}
                          alt={category.icon.altText ?? `${category.name} icon`}
                        />
                      ) : (
                        <span className="catalog-icon-unavailable">
                          <ImageOff size={16} aria-hidden="true" /> No approved
                          icon
                        </span>
                      )}
                    </td>
                    <td>
                      {category.parentId
                        ? (rootItems.find(
                            (item) => item.id === category.parentId,
                          )?.name ?? category.parentId)
                        : 'Root'}
                    </td>
                    <td>
                      <CatalogStatus active={category.active} />
                    </td>
                    <td>{category.sortOrder}</td>
                    <td>
                      <div className="catalog-row-actions">
                        <Button
                          variant="secondary"
                          disabled={blocked}
                          onClick={() => setEditing(category)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={
                            blocked || (!category.active && category.level > 0)
                          }
                          title={
                            !category.active && category.level > 0
                              ? 'Active subcategories are unavailable'
                              : undefined
                          }
                          onClick={() => setLifecycle(category)}
                        >
                          {category.active ? 'Deactivate' : 'Activate'}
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
              {active === 'all' && parent === 'all'
                ? 'No categories have been created.'
                : 'No categories match these filters.'}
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
          title={editing === 'new' ? 'Add category' : 'Edit category'}
          description="The backend owns stable identifiers and lifecycle rules."
        >
          <CategoryForm
            key={editing === 'new' ? 'new' : editing.id}
            record={editing === 'new' ? null : editing}
            session={catalog.session}
            pending={catalog.save.isPending}
            onClose={() => setEditing(null)}
            onSave={async (request) => {
              if (!catalog.session) throw new Error('Unauthorized');
              await catalog.save.mutateAsync(request);
              reset();
              setNotice('Category saved by the trusted backend.');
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
          entity="category"
          record={lifecycle}
          session={catalog.session}
          name={lifecycle.name}
          active={lifecycle.active}
          pending={catalog.active.isPending}
          onConfirm={async (operationId) => {
            if (!catalog.session) throw new Error('Unauthorized');
            await catalog.active.mutateAsync({
              categoryId: lifecycle.id,
              expectedRevision: lifecycle.revision,
              operationId,
              active: !lifecycle.active,
            });
            reset();
            setNotice(
              `Category ${lifecycle.active ? 'deactivated' : 'activated'} by the trusted backend.`,
            );
          }}
        />
      )}
    </div>
  );
}
