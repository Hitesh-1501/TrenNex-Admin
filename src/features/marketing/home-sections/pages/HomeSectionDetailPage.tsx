import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { SectionForm } from '../components/SectionForm';
import { LifecycleActions } from '../../shared/components/LifecycleActions';
import { MarketingRecoveryNotice } from '../../shared/components/MarketingRecoveryNotice';
import { useMarketingDetail } from '../../shared/hooks/useMarketingData';
import { validId } from '../../shared/services/marketing.service';

export function HomeSectionDetailPage() {
  const [refreshMessage, setRefreshMessage] = useState('');
  const { sectionId = '' } = useParams();
  const creating = sectionId === 'new';
  const valid = validId(sectionId);
  const query = useMarketingDetail(
    'section',
    creating || !valid ? null : sectionId,
  );
  const result = query.data?.result;
  const record = result && 'section' in result ? result.section : null;
  const refresh = async () => {
    setRefreshMessage('');
    const refreshed = await query.refetch();
    setRefreshMessage(
      refreshed.isError
        ? 'Home section refresh failed.'
        : 'Home section is up to date.',
    );
  };
  return (
    <div className="page-stack catalog-page marketing-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/home-sections">
            ← Home sections
          </Link>
          <span className="eyebrow">MARKETING / STAGING</span>
          <h1>
            {creating
              ? 'Create Home section'
              : (record?.title ?? 'Home section detail')}
          </h1>
          <p>Manage reviewed Android Home placements.</p>
        </div>
        {!creating && (
          <Button
            variant="secondary"
            busy={query.isFetching}
            busyLabel="Refreshing…"
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        )}
      </header>
      <MarketingRecoveryNotice />
      {refreshMessage && <p role="status">{refreshMessage}</p>}
      {!valid && (
        <section role="alert" className="surface catalog-state">
          Invalid section identifier.
        </section>
      )}
      {!creating && query.isPending && (
        <CatalogLoading label="Loading Home section" detail />
      )}
      {query.isError && (
        <section role="alert" className="surface catalog-state">
          <p>{catalogMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      )}
      {record?.schemaVersion === 1 && (
        <section className="surface banner-summary">
          <h2>Legacy section · read only</h2>
          <p>
            {record.status} · {record.type} · {record.productIds.length}{' '}
            products
          </p>
          <p>
            Legacy Home content needs a separately reviewed management or
            migration strategy.
          </p>
        </section>
      )}
      {record?.schemaVersion === 2 && (
        <LifecycleActions entity="section" record={record} />
      )}
      {valid &&
        (creating ||
          (record?.schemaVersion === 2 && record.status !== 'ARCHIVED')) && (
          <SectionForm
            key={
              record?.schemaVersion === 2
                ? `${record.id}:${record.revision}`
                : 'new'
            }
            record={record?.schemaVersion === 2 ? record : null}
          />
        )}
    </div>
  );
}
