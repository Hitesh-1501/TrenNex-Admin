import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAdminDashboard } from '../hooks/useAdminDashboard';
import { DashboardFailure } from '../types/dashboard.types';
import { formatUtcTimestamp } from '../utils/dashboard';
import { useDashboardFilters } from '../context/DashboardFiltersContext';
import { DashboardSections } from '../components/DashboardSections';
import { DashboardState } from '../components/DashboardState';

export function DashboardPage() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const { options, setOptions } = useDashboardFilters();
  const dashboard = useAdminDashboard(options);
  const scopes = dashboard.session?.scopes ?? [];
  const orders = scopes.includes('orders');
  const inventory = scopes.includes('inventory');
  const error =
    dashboard.error instanceof DashboardFailure
      ? dashboard.error.kind
      : 'unavailable';
  const visibleData =
    error === 'denied' || error === 'expired'
      ? dashboard.error
        ? null
        : dashboard.data
      : dashboard.data;

  return (
    <div className="page-stack dashboard-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">COMMERCE OVERVIEW / STAGING</span>
          <h1>Administrator workspace</h1>
          <p>
            A current view of the operations permitted by your administrator
            grant.
          </p>
        </div>
      </header>
      <div className="dashboard-toolbar" aria-label="Dashboard controls">
        {orders && (
          <label>
            Order activity range{' '}
            <select
              aria-label="Order activity range"
              value={options.days}
              onChange={(event) =>
                setOptions((current) => ({
                  ...current,
                  days: Number(event.target.value) as 7 | 30,
                }))
              }
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
            </select>
          </label>
        )}
        {inventory && (
          <label>
            Low-stock threshold{' '}
            <select
              aria-label="Low-stock threshold"
              value={options.lowStockThreshold}
              onChange={(event) =>
                setOptions((current) => ({
                  ...current,
                  lowStockThreshold: Number(event.target.value),
                }))
              }
            >
              {Array.from({ length: 20 }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {index + 1} units
                </option>
              ))}
            </select>
          </label>
        )}
        {dashboard.hasMetrics && (
          <Button
            variant="secondary"
            busy={dashboard.isFetching}
            busyLabel="Refreshing…"
            disabled={dashboard.isFetching}
            onClick={() => void dashboard.refresh()}
          >
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </Button>
        )}
      </div>
      <p className="dashboard-meta">
        Reporting timezone: UTC.{' '}
        {visibleData
          ? `Last successful update: ${formatUtcTimestamp(visibleData.generatedAt)} UTC.`
          : 'No successful update yet.'}
      </p>
      {visibleData &&
        dashboard.dataUpdatedAt > 0 &&
        now - dashboard.dataUpdatedAt > 60_000 && (
          <p className="dashboard-notice dashboard-warning" role="status">
            This snapshot is over one minute old. Use Refresh to request current
            data.
          </p>
        )}
      {!dashboard.hasMetrics ? (
        <DashboardState kind="no-scopes" />
      ) : dashboard.isPending ? (
        <div
          className="dashboard-loading"
          role="status"
          aria-label="Loading dashboard"
        >
          <div className="metric-grid">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="metric-card skeleton" key={index} />
            ))}
          </div>
          <p>Loading authorized dashboard data…</p>
        </div>
      ) : (
        <>
          {dashboard.isFetching && (
            <p className="dashboard-notice" role="status">
              Refreshing dashboard data…
            </p>
          )}
          {dashboard.error && visibleData && (
            <p className="dashboard-notice dashboard-warning" role="alert">
              Refresh failed. Showing previously validated data for this
              session.{' '}
              <button onClick={() => void dashboard.refresh()}>Retry</button>
            </p>
          )}
          {dashboard.error && !visibleData && (
            <DashboardState
              kind={error}
              retry={
                error === 'denied' || error === 'expired'
                  ? undefined
                  : () => void dashboard.refresh()
              }
            />
          )}
          {visibleData && <DashboardSections data={visibleData} />}
        </>
      )}
    </div>
  );
}
