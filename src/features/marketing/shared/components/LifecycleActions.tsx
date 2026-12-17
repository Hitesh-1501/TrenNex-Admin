import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { catalogMessage } from '@/lib/catalog/catalog';
import { useMarketingOperation } from '../context/marketing-operation-context';
import type { Campaign, ManagedSection } from '../schemas/marketing.schema';

export function LifecycleActions({
  entity,
  record,
}: {
  entity: 'campaign' | 'section';
  record: Campaign | ManagedSection;
}) {
  const [action, setAction] = useState<
    'PUBLISH' | 'SET_ACTIVE' | 'ARCHIVE' | null
  >(null);
  const [notice, setNotice] = useState('');
  const { execute, recovery, busy } = useMarketingOperation();
  const run = async () => {
    if (!action) return;
    setNotice('');
    try {
      await execute(entity, action, {
        operationId: crypto.randomUUID(),
        expectedRevision: record.revision,
        ...(entity === 'campaign'
          ? { campaignId: record.id }
          : { sectionId: record.id }),
        ...(action === 'SET_ACTIVE' ? { active: !record.active } : {}),
      });
      setNotice('The trusted backend confirmed the change.');
      setAction(null);
    } catch (error) {
      setNotice(catalogMessage(error));
    }
  };
  return (
    <section className="surface banner-summary">
      <div>
        <h2>Lifecycle</h2>
        <p>
          {record.status} · {record.active ? 'Active' : 'Inactive'} · revision{' '}
          {record.revision}
        </p>
        <p>
          Start{' '}
          {record.startAt
            ? new Date(record.startAt).toLocaleString()
            : 'immediate'}{' '}
          · Expiry{' '}
          {record.endAt ? new Date(record.endAt).toLocaleString() : 'none'}
        </p>
        <p className="catalog-note">
          The trusted backend rechecks targets, schedule, capacity and revision
          before each change.
        </p>
      </div>
      {record.status !== 'ARCHIVED' && (
        <div className="catalog-actions">
          {record.status === 'DRAFT' && (
            <Button
              disabled={!!recovery || busy}
              onClick={() => setAction('PUBLISH')}
            >
              Publish
            </Button>
          )}
          {record.status === 'PUBLISHED' && (
            <Button
              variant="secondary"
              disabled={!!recovery || busy}
              onClick={() => setAction('SET_ACTIVE')}
            >
              {record.active ? 'Deactivate' : 'Activate'}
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
      {notice && <p role="status">{notice}</p>}
      <CatalogDialog
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
        title={`Confirm ${action?.toLowerCase().replace('_', ' ') ?? 'change'}`}
        description="This operation uses the displayed revision. Review its trusted outcome before another change."
        busy={busy}
      >
        <div className="dialog-body marketing-dialog-actions">
          <Button variant="secondary" onClick={() => setAction(null)}>
            Cancel
          </Button>
          <Button
            variant={action === 'ARCHIVE' ? 'destructive' : 'primary'}
            busy={busy}
            disabled={!!recovery}
            onClick={() => void run()}
          >
            Confirm
          </Button>
        </div>
      </CatalogDialog>
    </section>
  );
}
