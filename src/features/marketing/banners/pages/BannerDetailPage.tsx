import { useState } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { bannerMessage } from '../utils/banner-message';
import { BannerForm } from '../components/BannerForm';
import { BannerRecoveryNotice } from '../components/BannerRecoveryNotice';
import { useBannerOperation } from '../hooks/useBannerOperation';
import { useBanner } from '../hooks/useBanners';
import { bannerIdSchema, type ManagedBanner } from '../schemas/banner.schema';

type Action = 'PUBLISH' | 'SET_ACTIVE' | 'ARCHIVE';

function actionLabel(action: Action, active: boolean) {
  if (action === 'PUBLISH') return 'Publish banner';
  if (action === 'ARCHIVE') return 'Archive banner';
  return active ? 'Deactivate banner' : 'Activate banner';
}

export function BannerDetailPage() {
  const { bannerId } = useParams();
  const creating = bannerId === 'new';
  const valid =
    bannerId && bannerIdSchema.safeParse(bannerId).success ? bannerId : null;
  const { query } = useBanner(creating ? null : valid);
  const { execute, recovery, busy } = useBannerOperation();
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState('');
  const record = query.data?.result.banner;
  const managed = record?.schemaVersion === 2 ? record : null;
  const runAction = async (item: ManagedBanner, selected: Action) => {
    setNotice('');
    try {
      await execute(selected, {
        operationId: crypto.randomUUID(),
        bannerId: item.id,
        expectedRevision: item.revision,
        ...(selected === 'SET_ACTIVE' ? { active: !item.active } : {}),
      });
      setNotice('The trusted backend confirmed this banner change.');
      setAction(null);
    } catch (error) {
      setNotice(bannerMessage(error));
    }
  };
  return (
    <div className="page-stack catalog-page banner-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/banners">
            <ArrowLeft size={16} aria-hidden="true" /> Banners
          </Link>
          <span className="eyebrow">MARKETING / STAGING</span>
          <h1>
            {creating
              ? 'Create banner draft'
              : (record?.title ?? 'Banner detail')}
          </h1>
          <p>
            {creating
              ? 'Prepare a reviewed Home hero banner.'
              : 'Review trusted banner metadata and supported lifecycle actions.'}
          </p>
        </div>
        {!creating && (
          <Button variant="secondary" onClick={() => void query.refetch()}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </Button>
        )}
      </header>
      <BannerRecoveryNotice />
      {!valid && (
        <section className="surface catalog-state" role="alert">
          Invalid banner identifier.
        </section>
      )}
      {valid && !creating && query.isPending && (
        <CatalogLoading label="Loading banner" detail />
      )}
      {valid && !creating && query.isError && (
        <section className="surface catalog-state" role="alert">
          <h2>Banner unavailable</h2>
          <p>{catalogMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      )}
      {record?.schemaVersion === 1 && (
        <section className="surface banner-legacy">
          <h2>Legacy banner · read only</h2>
          <p>
            Existing Android banner records cannot be edited here. Migration or
            management support will be reviewed separately.
          </p>
          {record.image && (
            <img src={record.image.url} alt={record.image.altText} />
          )}
          <dl>
            <dt>Title</dt>
            <dd>{record.title}</dd>
            <dt>Subtitle</dt>
            <dd>{record.subtitle || '—'}</dd>
            <dt>Destination</dt>
            <dd>
              {record.actionType} · {record.actionValue || '—'}
            </dd>
            <dt>Status</dt>
            <dd>
              {record.status} · {record.active ? 'Active' : 'Inactive'}
            </dd>
            <dt>Placement / order</dt>
            <dd>
              {record.placement} · {record.sortOrder}
            </dd>
          </dl>
        </section>
      )}
      {managed && (
        <section className="surface banner-summary">
          <div>
            <h2>Lifecycle</h2>
            <p>
              {managed.status} · {managed.active ? 'Active' : 'Inactive'} ·
              revision {managed.revision}
            </p>
            <p>
              Start:{' '}
              {managed.startAt
                ? new Date(managed.startAt).toLocaleString()
                : 'immediate'}{' '}
              · End:{' '}
              {managed.endAt
                ? new Date(managed.endAt).toLocaleString()
                : 'none'}
            </p>
            <p className="catalog-note">
              Archived banners are terminal. Publication requires approved
              media, an active destination, in-stock or low-stock product
              targets, a valid schedule and fewer than five overlapping Home
              banners including legacy banners. The backend checks current state
              before every change.
            </p>
            {managed.destination.type === 'PROMOTION' && (
              <p role="status">
                Promotion destinations remain draft only until C6.4.
              </p>
            )}
          </div>
          {managed.status !== 'ARCHIVED' && (
            <div className="catalog-actions">
              {managed.status === 'DRAFT' && (
                <Button
                  disabled={
                    !!recovery ||
                    busy ||
                    managed.destination.type === 'PROMOTION'
                  }
                  onClick={() => setAction('PUBLISH')}
                >
                  Publish
                </Button>
              )}
              {managed.status === 'PUBLISHED' && (
                <Button
                  variant="secondary"
                  disabled={!!recovery || busy}
                  onClick={() => setAction('SET_ACTIVE')}
                >
                  {managed.active ? 'Deactivate' : 'Activate'}
                </Button>
              )}
              <Button
                variant="destructive"
                disabled={!!recovery || busy}
                onClick={() => setAction('ARCHIVE')}
              >
                Archive
              </Button>
            </div>
          )}
        </section>
      )}
      {notice && (
        <p role="status" className="surface catalog-state">
          {notice}
        </p>
      )}
      {valid &&
        (creating || managed) &&
        (creating || managed?.status !== 'ARCHIVED') && (
          <div id="edit">
            <BannerForm
              key={managed ? `${managed.id}:${managed.revision}` : 'new'}
              record={managed}
            />
          </div>
        )}
      <CatalogDialog
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
        title={
          action && managed
            ? actionLabel(action, managed.active)
            : 'Confirm banner change'
        }
        description="This trusted operation uses the displayed revision. Review the outcome before making another change."
        busy={busy}
      >
        <p>
          Changes may affect the Android Home banner. The backend will validate
          media, destination eligibility, schedule and slot capacity.
        </p>
        <div className="catalog-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setAction(null)}
          >
            Cancel
          </Button>
          <Button
            variant={action === 'ARCHIVE' ? 'destructive' : 'primary'}
            busy={busy}
            disabled={!!recovery}
            onClick={() => {
              if (managed && action) void runAction(managed, action);
            }}
          >
            Confirm
          </Button>
        </div>
      </CatalogDialog>
    </div>
  );
}
