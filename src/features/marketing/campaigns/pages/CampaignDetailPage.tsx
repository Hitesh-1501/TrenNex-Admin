import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { OfferForm } from '../../shared/components/OfferForm';
import { LifecycleActions } from '../../shared/components/LifecycleActions';
import { MarketingRecoveryNotice } from '../../shared/components/MarketingRecoveryNotice';
import { useMarketingDetail } from '../../shared/hooks/useMarketingData';
import { validId } from '../../shared/services/marketing.service';

export function CampaignDetailPage() {
  const [refreshMessage, setRefreshMessage] = useState('');
  const { campaignId = '' } = useParams();
  const creating = campaignId === 'new';
  const valid = validId(campaignId);
  const query = useMarketingDetail(
    'campaign',
    creating || !valid ? null : campaignId,
  );
  const result = query.data?.result;
  const record = result && 'campaign' in result ? result.campaign : null;
  const refresh = async () => {
    setRefreshMessage('');
    const refreshed = await query.refetch();
    setRefreshMessage(
      refreshed.isError
        ? 'Promotion refresh failed.'
        : 'Promotion is up to date.',
    );
  };
  return (
    <div className="page-stack catalog-page marketing-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/promotions">
            ← Promotions
          </Link>
          <span className="eyebrow">MARKETING / STAGING</span>
          <h1>
            {creating
              ? 'Create campaign draft'
              : (record?.label ?? 'Campaign detail')}
          </h1>
          <p>Prepare automatic promotions for eligible staging products.</p>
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
          Invalid campaign identifier.
        </section>
      )}
      {!creating && query.isPending && (
        <CatalogLoading label="Loading campaign" detail />
      )}
      {query.isError && (
        <section role="alert" className="surface catalog-state">
          <p>{catalogMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      )}
      {record && <LifecycleActions entity="campaign" record={record} />}
      {(creating || record?.status !== 'ARCHIVED') &&
        valid &&
        (creating || record) && (
          <OfferForm
            key={record ? `${record.id}:${record.revision}` : 'new'}
            entity="campaign"
            record={record}
          />
        )}
    </div>
  );
}
