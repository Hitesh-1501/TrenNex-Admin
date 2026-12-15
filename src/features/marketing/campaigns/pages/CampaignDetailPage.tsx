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
  const { campaignId = '' } = useParams();
  const creating = campaignId === 'new';
  const valid = validId(campaignId);
  const query = useMarketingDetail(
    'campaign',
    creating || !valid ? null : campaignId,
  );
  const result = query.data?.result;
  const record = result && 'campaign' in result ? result.campaign : null;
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
          <p>
            Prepare automatic promotions. Checkout integration is pending C6.6.
          </p>
        </div>
        {!creating && (
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Refresh
          </Button>
        )}
      </header>
      <MarketingRecoveryNotice />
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
