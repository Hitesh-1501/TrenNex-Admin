import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  CatalogErrorState,
  CatalogLoading,
} from '@/components/catalog/CatalogStates';
import { CatalogRecoveryNotice } from '@/components/catalog/CatalogRecoveryNotice';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { listCategories } from '@/features/categories';
import { listBrands } from '@/features/brands';
import { useCatalogView } from '@/features/catalog-view';
import { useAuthorization } from '@/features/authorization';
import {
  CatalogFailure,
  catalogKey,
  catalogOwner,
} from '@/lib/catalog/catalog';
import { ProductList } from '../components/ProductList';
import { useProducts } from '../hooks/useProducts';
import { useProductReferences } from '../hooks/useProductReferences';
import { normalizedPrefix } from '../utils/product';

export function ProductsPage() {
  const navigate = useNavigate();
  const { products: view, setProducts: setView, attempts } = useCatalogView();
  const { status, categoryId, brandId, order, search, cursors, page } = view;
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    const next = normalizedPrefix(searchInput);
    const timer = window.setTimeout(() => {
      setView((current) =>
        current.search === next
          ? current
          : {
              ...current,
              search: next,
              order: next ? 'nameAsc' : current.order,
              categoryId: next ? '' : current.categoryId,
              brandId: next ? '' : current.brandId,
              cursors: [''],
              page: 0,
            },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, setView]);
  const filters = {
    ...(status !== 'all' ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(brandId ? { brandId } : {}),
    order,
    ...(search ? { searchPrefix: search } : {}),
    ...(cursors[page] ? { cursor: cursors[page] } : {}),
  };
  const products = useProducts(filters);
  const { failClosed } = useAuthorization();
  const owner = products.session ? catalogOwner(products.session) : null;
  const attempt =
    owner && attempts.productSave?.owner === owner
      ? attempts.productSave
      : null;
  const productBusy = Boolean(
    owner &&
    (
      [
        'productSave',
        'variantSave',
        'variantActive',
        'productPublish',
        'productArchive',
      ] as const
    ).some((slot) => attempts[slot]?.owner === owner),
  );
  const categories = useInfiniteQuery({
    queryKey: products.session
      ? catalogKey(products.session, STAGING_PROJECT_ID, 'categories', [
          'product-filter',
        ])
      : ['adminCatalog', 'inactive', 'product-categories'],
    enabled: Boolean(products.session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listCategories(
        {
          limit: 25,
          active: true,
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (result) => result.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  const brands = useInfiniteQuery({
    queryKey: products.session
      ? catalogKey(products.session, STAGING_PROJECT_ID, 'brands', [
          'product-filter',
        ])
      : ['adminCatalog', 'inactive', 'product-brands'],
    enabled: Boolean(products.session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listBrands(
        {
          limit: 25,
          active: true,
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (result) => result.result.nextCursor,
    retry: false,
    refetchOnMount: false,
  });
  useEffect(() => {
    for (const error of [categories.error, brands.error])
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
  }, [categories.error, brands.error, failClosed]);
  const categoryItems =
    categories.data?.pages.flatMap((result) => result.result.items) ?? [];
  const brandItems =
    brands.data?.pages.flatMap((result) => result.result.items) ?? [];
  const data = products.query.data?.result;
  const references = useProductReferences(
    data?.items.flatMap((item) => (item.categoryId ? [item.categoryId] : [])) ??
      [],
    data?.items.flatMap((item) => (item.brandId ? [item.brandId] : [])) ?? [],
  );
  const categoryNames = new Map(
    [...categoryItems, ...(references.data?.result.categories ?? [])].map(
      (item) => [item.id, item.name] as const,
    ),
  );
  const brandNames = new Map(
    [...brandItems, ...(references.data?.result.brands ?? [])].map(
      (item) => [item.id, item.name] as const,
    ),
  );
  const update = (patch: Partial<typeof view>) =>
    setView((current) => ({ ...current, ...patch, cursors: [''], page: 0 }));
  return (
    <div className="page-stack catalog-page product-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">CATALOG / STAGING</span>
          <h1>Products</h1>
          <p>Review product drafts and approved catalog information.</p>
        </div>
        <Link
          className={`button button-primary${productBusy ? ' product-link-disabled' : ''}`}
          to={productBusy ? '#' : '/products/new'}
          aria-disabled={productBusy}
          onClick={(event) => {
            if (productBusy) event.preventDefault();
          }}
        >
          <Plus size={16} aria-hidden="true" /> Create draft
        </Link>
      </header>
      <div className="catalog-toolbar product-toolbar">
        <label>
          Search product name{' '}
          <input
            className="field"
            value={searchInput}
            maxLength={80}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name begins with…"
          />
        </label>
        <label>
          Status{' '}
          <select
            className="field"
            value={status}
            onChange={(event) =>
              update({
                status: event.target.value as typeof status,
                categoryId: '',
                brandId: '',
              })
            }
          >
            <option value="all">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label>
          Category{' '}
          <select
            className="field"
            value={categoryId}
            disabled={status === 'all' || Boolean(search)}
            onChange={(event) =>
              update({
                categoryId: event.target.value,
                brandId: '',
                order: 'updatedDesc',
              })
            }
          >
            <option value="">All categories</option>
            {categoryId && !categoryNames.has(categoryId) && (
              <option value={categoryId}>{categoryId}</option>
            )}
            {categoryItems.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Brand{' '}
          <select
            className="field"
            value={brandId}
            disabled={status === 'all' || Boolean(search)}
            onChange={(event) =>
              update({
                brandId: event.target.value,
                categoryId: '',
                order: 'updatedDesc',
              })
            }
          >
            <option value="">All brands</option>
            {brandId && !brandNames.has(brandId) && (
              <option value={brandId}>{brandId}</option>
            )}
            {brandItems.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort{' '}
          <select
            className="field"
            value={order}
            disabled={Boolean(search)}
            onChange={(event) =>
              update({
                order: event.target.value as typeof order,
                categoryId: '',
                brandId: '',
              })
            }
          >
            <option value="updatedDesc">Recently updated</option>
            <option value="nameAsc">Name A–Z</option>
          </select>
        </label>
        <Button
          variant="secondary"
          busy={products.query.isFetching}
          busyLabel="Refreshing…"
          disabled={products.query.isFetching}
          onClick={() => void products.refresh()}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
        {categories.hasNextPage && (
          <Button
            variant="secondary"
            busy={categories.isFetchingNextPage}
            busyLabel="Loading categories…"
            disabled={categories.isFetchingNextPage}
            onClick={() => void categories.fetchNextPage()}
          >
            More categories
          </Button>
        )}
        {brands.hasNextPage && (
          <Button
            variant="secondary"
            busy={brands.isFetchingNextPage}
            busyLabel="Loading brands…"
            disabled={brands.isFetchingNextPage}
            onClick={() => void brands.fetchNextPage()}
          >
            More brands
          </Button>
        )}
      </div>
      <p className="catalog-note">
        Category or brand filtering requires a status. Search matches a
        normalized name prefix; it uses name order and clears category or brand
        filters.
      </p>
      {(categories.isError || brands.isError) && (
        <p role="alert" className="catalog-error">
          Some category or brand names are unavailable. Identifiers remain
          visible.
        </p>
      )}
      {attempt && (
        <CatalogRecoveryNotice
          label="Product save"
          status={attempt.status}
          onResume={() =>
            navigate(
              attempt.record
                ? `/products/${attempt.record.id}`
                : '/products/new',
            )
          }
        />
      )}
      {products.query.isFetching && data && (
        <p role="status" className="catalog-note">
          Refreshing products…
        </p>
      )}
      {products.query.isFetching && !data && (
        <CatalogLoading label="Loading products…" />
      )}
      {products.query.isError && !data && (
        <CatalogErrorState
          error={products.query.error}
          retry={() => void products.refresh()}
        />
      )}
      {products.query.isError && data && (
        <p role="alert" className="catalog-error">
          Refresh failed. The list is an earlier snapshot.
        </p>
      )}
      {data && (
        <ProductList
          items={data.items}
          page={page}
          nextCursor={data.nextCursor}
          fetching={products.query.isFetching}
          categoryNames={categoryNames}
          brandNames={brandNames}
          onPrevious={() =>
            setView((current) => ({ ...current, page: current.page - 1 }))
          }
          onNext={() => {
            if (data.nextCursor)
              setView((current) => ({
                ...current,
                cursors: [
                  ...current.cursors.slice(0, current.page + 1),
                  data.nextCursor!,
                ],
                page: current.page + 1,
              }));
          }}
        />
      )}
    </div>
  );
}
