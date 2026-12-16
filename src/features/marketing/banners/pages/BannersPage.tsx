import { useState } from 'react';
import { Link } from 'react-router';
import { Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { BannerRecoveryNotice } from '../components/BannerRecoveryNotice';
import { useBannerOperation } from '../hooks/useBannerOperation';
import { useBanners } from '../hooks/useBanners';
import type { Banner } from '../schemas/banner.schema';

function date(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : '—';
}

function row(item: Banner) {
  const legacy = item.schemaVersion === 1;
  const target = legacy
    ? `${item.actionType}${item.actionValue ? ` · ${item.actionValue}` : ''}`
    : item.destination.type === 'DISPLAY_ONLY'
      ? 'Display only'
      : `${item.destination.type} · ${item.destination.id}`;
  return (
    <tr key={`${item.schemaVersion}-${item.id}`}>
      <td>
        {item.image ? (
          <img
            className="banner-table-image"
            src={item.image.url}
            alt={item.image.altText}
            loading="lazy"
          />
        ) : (
          <span>—</span>
        )}
      </td>
      <td>
        <strong>{item.title}</strong>
        <span className="banner-row-subtitle">{item.subtitle}</span>
        {legacy && <small>Legacy · read only</small>}
      </td>
      <td>{target}</td>
      <td>
        {item.placement} · {item.sortOrder}
      </td>
      <td>
        {item.status}
        <small>{item.active ? 'Active' : 'Inactive'}</small>
      </td>
      <td>{legacy ? '—' : `${date(item.startAt)} → ${date(item.endAt)}`}</td>
      <td>{legacy ? '—' : date(item.updatedAt)}</td>
      <td>
        <div className="catalog-actions">
          <Link className="button button-secondary" to={`/banners/${item.id}`}>
            View
          </Link>
          {!legacy && item.status !== 'ARCHIVED' && (
            <Link
              className="button button-ghost"
              to={`/banners/${item.id}#edit`}
            >
              Edit
            </Link>
          )}
        </div>
      </td>
    </tr>
  );
}

export function BannersPage() {
  const [status, setStatus] = useState('all');
  const [active, setActive] = useState('all');
  const [cursors, setCursors] = useState(['']);
  const [page, setPage] = useState(0);
  const [refreshMessage, setRefreshMessage] = useState('');
  const { recovery, busy } = useBannerOperation();
  const { query } = useBanners({
    placement: 'HOME_HERO',
    ...(status !== 'all'
      ? {
          status: status as
            'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'LEGACY_ACTIVE',
        }
      : {}),
    ...(active !== 'all' ? { active: active === 'active' } : {}),
    ...(cursors[page] ? { cursor: cursors[page] } : {}),
  });
  const data = query.data?.result;
  const reset = () => {
    setCursors(['']);
    setPage(0);
    setRefreshMessage('');
  };
  const refresh = async () => {
    setRefreshMessage('');
    const result = await query.refetch();
    setRefreshMessage(
      result.isError ? 'Banner refresh failed.' : 'Banner list is up to date.',
    );
  };
  return (
    <div className="page-stack catalog-page banner-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">MARKETING / STAGING</span>
          <h1>Banners</h1>
          <p>Review Home hero placements and manage trusted banner drafts.</p>
        </div>
        <Link
          className={`button button-primary${recovery || busy ? ' banner-link-disabled' : ''}`}
          aria-disabled={Boolean(recovery || busy)}
          to={recovery || busy ? '/banners' : '/banners/new'}
        >
          <Plus size={16} aria-hidden="true" /> Create banner
        </Link>
      </header>
      <BannerRecoveryNotice />
      <div className="banner-filters surface">
        <label>
          Status{' '}
          <select
            className="field"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              reset();
            }}
          >
            <option value="all">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
            <option value="LEGACY_ACTIVE">Legacy</option>
          </select>
        </label>
        <label>
          Activation{' '}
          <select
            className="field"
            value={active}
            onChange={(event) => {
              setActive(event.target.value);
              reset();
            }}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <Button
          variant="secondary"
          busy={query.isFetching}
          busyLabel="Refreshing…"
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
        {refreshMessage && (
          <p className="banner-refresh-status" role="status">
            {refreshMessage}
          </p>
        )}
      </div>
      {query.isPending && <CatalogLoading label="Loading banners" />}
      {query.isError && (
        <section className="surface catalog-state" role="alert">
          <h2>Banners unavailable</h2>
          <p>{catalogMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      )}
      {data && !query.isError && (
        <>
          {data.items.length + (data.legacyItems?.length ?? 0) === 0 ? (
            <section className="surface catalog-state">
              <h2>No banners in this page</h2>
              <p>Adjust the supported filters or create a draft.</p>
            </section>
          ) : (
            <div className="surface banner-table-wrap">
              <table className="banner-table">
                <caption className="sr-only">
                  Managed and legacy Home hero banners
                </caption>
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Title</th>
                    <th>Destination</th>
                    <th>Placement / order</th>
                    <th>Status</th>
                    <th>Schedule</th>
                    <th>Updated</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(row)}
                  {(data.legacyItems ?? []).map(row)}
                </tbody>
              </table>
            </div>
          )}
          {(page > 0 || data.nextCursor) && (
            <nav className="catalog-actions" aria-label="Banner pages">
              <Button
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span>Page {page + 1}</span>
              <Button
                variant="secondary"
                disabled={!data.nextCursor}
                onClick={() => {
                  if (data.nextCursor) {
                    setCursors((old) => [
                      ...old.slice(0, page + 1),
                      data.nextCursor!,
                    ]);
                    setPage(page + 1);
                  }
                }}
              >
                Next
              </Button>
            </nav>
          )}
          {data.legacyItems?.length ? (
            <p className="catalog-note">
              Legacy banners are read only. Migration or management support will
              be reviewed separately.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
