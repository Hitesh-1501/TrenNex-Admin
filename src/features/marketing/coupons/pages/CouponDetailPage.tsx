import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/forms/fields';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { OfferForm } from '../../shared/components/OfferForm';
import { MarketingRecoveryNotice } from '../../shared/components/MarketingRecoveryNotice';
import { useMarketingOperation } from '../../shared/context/marketing-operation-context';
import { useMarketingDetail } from '../../shared/hooks/useMarketingData';
import { validId } from '../../shared/services/marketing.service';
import { localDateTime, utcDateTime } from '../../shared/utils/marketing-form';

export function CouponDetailPage() {
  const { couponId = '' } = useParams();
  const creating = couponId === 'new';
  const valid = validId(couponId);
  const query = useMarketingDetail(
    'coupon',
    creating || !valid ? null : couponId,
  );
  const result = query.data?.result;
  const record = result && 'coupon' in result ? result.coupon : null;
  const { execute, recovery, busy } = useMarketingOperation();
  const [active, setActive] = useState<boolean | null>(null);
  const [endLocal, setEndLocal] = useState<string | null>(null);
  const [globalLimit, setGlobalLimit] = useState<number | null>(null);
  const [perUserLimit, setPerUserLimit] = useState<number | null>(null);
  const [archive, setArchive] = useState(false);
  const [notice, setNotice] = useState('');
  const [refreshMessage, setRefreshMessage] = useState('');
  const submitting = useRef(false);
  const refresh = async () => {
    setRefreshMessage('');
    const refreshed = await query.refetch();
    setRefreshMessage(
      refreshed.isError ? 'Coupon refresh failed.' : 'Coupon is up to date.',
    );
  };
  const run = async (kind: 'UPDATE' | 'ARCHIVE') => {
    if (!record || submitting.current || busy || recovery) return;
    submitting.current = true;
    setNotice('');
    try {
      await execute('coupon', kind, {
        operationId: crypto.randomUUID(),
        couponId: record.id,
        expectedRevision: record.revision,
        ...(kind === 'UPDATE'
          ? {
              ...(active !== null ? { active } : {}),
              ...(endLocal !== null ? { endAt: utcDateTime(endLocal) } : {}),
              ...(globalLimit !== null ? { globalLimit } : {}),
              ...(perUserLimit !== null ? { perUserLimit } : {}),
            }
          : {}),
      });
      setNotice('The trusted backend confirmed the coupon change.');
      setArchive(false);
      setActive(null);
      setEndLocal(null);
      setGlobalLimit(null);
      setPerUserLimit(null);
    } catch (error) {
      setNotice(catalogMessage(error));
    } finally {
      submitting.current = false;
    }
  };
  return (
    <div className="page-stack catalog-page marketing-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/coupons">
            ← Coupons
          </Link>
          <span className="eyebrow">MARKETING / STAGING</span>
          <h1>
            {creating ? 'Create coupon' : (record?.label ?? 'Coupon detail')}
          </h1>
          <p>Codes are generated only by the trusted backend.</p>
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
          Invalid coupon identifier.
        </section>
      )}
      {!creating && query.isPending && (
        <CatalogLoading label="Loading coupon" detail />
      )}
      {query.isError && (
        <section role="alert" className="surface catalog-state">
          <p>{catalogMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </section>
      )}
      {creating && <OfferForm entity="coupon" record={null} />}
      {record && (
        <>
          <section className="surface banner-summary marketing-coupon-summary">
            <div className="marketing-coupon-summary-content">
              <h2>{record.label}</h2>
              <p>
                Code ••••{record.codeLast4} · {record.status} ·{' '}
                {record.active ? 'Active' : 'Inactive'} · revision{' '}
                {record.revision}
              </p>
              <p>
                {record.discount.type === 'PERCENT_BPS'
                  ? `${(record.discount.valueMinorOrBps / 100).toFixed(2)}%`
                  : `₹${(record.discount.valueMinorOrBps / 100).toFixed(2)}`}{' '}
                · {record.target.type} · {record.target.ids.length} targets
              </p>
              <p>
                {record.redeemedCount} / {record.globalLimit} redemptions ·{' '}
                {record.perUserLimit} per user
              </p>
              <p className="catalog-note">
                The full code cannot be retrieved through ordinary list or
                detail requests. Archive is terminal.
              </p>
            </div>
          </section>
          {record.status !== 'ARCHIVED' && (
            <section className="surface catalog-form marketing-coupon-edit">
              <h2>Edit supported coupon fields</h2>
              <div className="marketing-form-grid">
                <label>
                  Activation{' '}
                  <select
                    className="field"
                    value={active === null ? '' : String(active)}
                    onChange={(event) =>
                      setActive(
                        event.target.value === ''
                          ? null
                          : event.target.value === 'true',
                      )
                    }
                  >
                    <option value="">Keep current</option>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </label>
                <label>
                  Expiry ({Intl.DateTimeFormat().resolvedOptions().timeZone}){' '}
                  <Input
                    type="datetime-local"
                    value={endLocal ?? localDateTime(record.endAt)}
                    onChange={(event) => setEndLocal(event.target.value)}
                  />
                </label>
                <label>
                  Global limit{' '}
                  <Input
                    type="number"
                    min={1}
                    max={1_000_000}
                    value={globalLimit ?? record.globalLimit}
                    onChange={(event) =>
                      setGlobalLimit(Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Per-user limit{' '}
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={perUserLimit ?? record.perUserLimit}
                    onChange={(event) =>
                      setPerUserLimit(Number(event.target.value))
                    }
                  />
                </label>
              </div>
              <div className="marketing-dialog-actions marketing-coupon-edit-actions">
                <Button
                  disabled={
                    !!recovery ||
                    (active === null &&
                      endLocal === null &&
                      globalLimit === null &&
                      perUserLimit === null)
                  }
                  busy={busy}
                  onClick={() => void run('UPDATE')}
                >
                  Save supported changes
                </Button>
                <Button
                  variant="destructive"
                  disabled={!!recovery || busy}
                  onClick={() => setArchive(true)}
                >
                  Archive
                </Button>
              </div>
              {notice && <p role="status">{notice}</p>}
            </section>
          )}
          <CatalogDialog
            open={archive}
            onOpenChange={setArchive}
            title="Archive coupon"
            description="Archive is terminal. Review the current revision before proceeding."
            busy={busy}
          >
            <div className="dialog-body marketing-dialog-actions">
              <Button variant="secondary" onClick={() => setArchive(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={!!recovery}
                busy={busy}
                onClick={() => void run('ARCHIVE')}
              >
                Confirm archive
              </Button>
            </div>
          </CatalogDialog>
        </>
      )}
    </div>
  );
}
