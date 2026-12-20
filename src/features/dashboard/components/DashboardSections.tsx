import { lazy, Suspense } from 'react';
import type { DashboardResponse } from '../schemas/dashboard.schema';
import { formatRupees, formatUtcDate } from '../utils/dashboard';
import { MetricCard } from './MetricCard';
import { OperationalInsights } from './insights/OperationalInsights';

const CatalogCompositionChart = lazy(() =>
  import('./charts/DashboardCharts').then((module) => ({
    default: module.CatalogCompositionChart,
  })),
);
const InventoryHealthChart = lazy(() =>
  import('./charts/DashboardCharts').then((module) => ({
    default: module.InventoryHealthChart,
  })),
);
const OrderActivityChart = lazy(() =>
  import('./charts/DashboardCharts').then((module) => ({
    default: module.OrderActivityChart,
  })),
);
const PromotionStatusChart = lazy(() =>
  import('./charts/DashboardCharts').then((module) => ({
    default: module.PromotionStatusChart,
  })),
);
function ChartLoading() {
  return (
    <div
      className="surface dashboard-chart dashboard-chart-loading"
      role="status"
    >
      Loading chart…
    </div>
  );
}

export function DashboardSections({ data }: { data: DashboardResponse }) {
  const { catalog, inventory, orders, promotions } = data.sections;
  return (
    <>
      {catalog && (
        <section aria-labelledby="catalog-title" className="dashboard-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">CATALOG</span>
              <h2 id="catalog-title">Catalog overview</h2>
            </div>
          </div>
          <div className="metric-grid">
            <MetricCard
              label="Active products"
              value={catalog.activeProducts}
              detail="Published catalog"
            />
            <MetricCard
              label="Active categories"
              value={catalog.categories}
              detail="Discoverable groups"
            />
            <MetricCard
              label="Active brands"
              value={catalog.brands}
              detail="Brand records"
            />
            <MetricCard
              label="Product variants"
              value={catalog.variants}
              detail="Includes inactive variants"
            />
          </div>
          <Suspense fallback={<ChartLoading />}>
            <CatalogCompositionChart catalog={catalog} />
          </Suspense>
        </section>
      )}
      {inventory && (
        <section
          aria-labelledby="inventory-title"
          className="dashboard-section"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">INVENTORY</span>
              <h2 id="inventory-title">Stock position</h2>
            </div>
            <span className="section-aside">
              Low stock: 1–{inventory.lowStockThreshold} available
            </span>
          </div>
          <div className="metric-grid">
            <MetricCard
              label="Tracked variants"
              value={inventory.totalTrackedVariants}
              detail="Inventory records"
            />
            <MetricCard
              label="In stock"
              value={inventory.inStockCount}
              detail={`Above ${inventory.lowStockThreshold} available`}
            />
            <MetricCard
              label="Low stock"
              value={inventory.lowStockCount}
              detail="Needs attention"
            />
            <MetricCard
              label="Out of stock"
              value={inventory.outOfStockCount}
              detail="Zero available"
            />
            <MetricCard
              label="Unclassified"
              value={inventory.unclassifiedCount}
              detail="Missing or invalid availability"
            />
          </div>
          <Suspense fallback={<ChartLoading />}>
            <InventoryHealthChart inventory={inventory} />
          </Suspense>
          <div className="surface dashboard-list">
            <h3>Inventory alerts</h3>
            {inventory.alerts.length ? (
              <ul>
                {inventory.alerts.map((alert) => (
                  <li key={alert.variantId}>
                    <span className="dashboard-id">{alert.variantId}</span>
                    <span className="dashboard-id">
                      Product {alert.productId}
                    </span>
                    <strong
                      className={
                        alert.available === 0
                          ? 'dashboard-danger'
                          : 'dashboard-warning'
                      }
                    >
                      {alert.available} available
                    </strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No variants are currently in the alert range.</p>
            )}
          </div>
        </section>
      )}
      {orders && (
        <section aria-labelledby="orders-title" className="dashboard-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">ORDERS</span>
              <h2 id="orders-title">Placed orders</h2>
            </div>
            <span className="section-aside">
              All-time totals · Activity window{' '}
              {formatUtcDate(data.orderActivityRange.start)} to{' '}
              {formatUtcDate(
                new Date(
                  Date.parse(data.orderActivityRange.endExclusive) - 1,
                ).toISOString(),
              )}{' '}
              UTC
            </span>
          </div>
          <p className="dashboard-notice" role="status">
            {'integrityState' in orders
              ? orders.integrityState === 'VERIFIED_COMPLETE'
                ? `Verified through ${orders.coverageBoundary ?? 'a trusted snapshot'}.`
                : orders.integrityState === 'VERIFIED_AS_OF'
                  ? `Verified as of ${orders.verifiedAsOf ?? 'an earlier snapshot'}; ${orders.pendingContributions ? `${orders.pendingContributions} contributions pending.` : 'a current certificate is pending.'}`
                  : `Order metrics unavailable: ${orders.integrityState.replaceAll('_', ' ').toLowerCase()}.`
              : 'Query-matched order counts; historical integrity is unverified.'}
          </p>
          <div className="metric-grid">
            <MetricCard
              label={
                'integrityState' in orders
                  ? 'Placed orders'
                  : 'Query-matched placed orders'
              }
              value={orders.totalPlacedOrders ?? 'Unavailable'}
              detail={
                'integrityState' in orders
                  ? orders.integrityState.replaceAll('_', ' ')
                  : 'All-time · Historical integrity unverified'
              }
            />
            <MetricCard
              label="Cancelled orders"
              value={orders.cancelledOrders ?? 'Unavailable'}
              detail="Included in placed count"
            />
            <MetricCard
              label="Placed order value"
              value={
                orders.placedOrderValue.available
                  ? formatRupees(orders.placedOrderValue.minor)
                  : 'Unavailable'
              }
              detail={
                'integrityState' in orders
                  ? 'Original payable value'
                  : 'Historical pricing unverified'
              }
            />
            <MetricCard
              label="Non-cancelled orders"
              value={orders.nonCancelledOrders ?? 'Unavailable'}
              detail={
                'integrityState' in orders
                  ? 'Original placement cohort'
                  : 'All-time query matches'
              }
            />
            <MetricCard
              label="Non-cancelled order value"
              value={
                orders.nonCancelledOrderValue.available
                  ? formatRupees(orders.nonCancelledOrderValue.minor)
                  : 'Unavailable'
              }
              detail={
                'integrityState' in orders
                  ? 'Original payable value'
                  : 'Historical pricing unverified'
              }
            />
            {'integrityState' in orders && (
              <MetricCard
                label="Cancelled placed value"
                value={
                  orders.cancelledPlacedValue.available
                    ? formatRupees(orders.cancelledPlacedValue.minor)
                    : 'Unavailable'
                }
                detail="Original payable value"
              />
            )}
            <MetricCard
              label="Collected payment value"
              value="Unavailable"
              detail="No settlement ledger"
            />
          </div>
          <Suspense fallback={<ChartLoading />}>
            <OrderActivityChart
              orders={orders}
              range={data.orderActivityRange}
            />
          </Suspense>
          <div className="surface dashboard-list">
            <h3>Recent placed orders</h3>
            {orders.recent.length ? (
              <div
                className="table-scroll"
                role="region"
                aria-label="Recent orders"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Order ID</th>
                      <th scope="col">Status</th>
                      <th scope="col">Placed (UTC)</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.recent.map((order) => (
                      <tr key={order.orderId}>
                        <td className="dashboard-id">{order.orderId}</td>
                        <td>
                          <span className="status status-success">
                            {order.status}
                          </span>
                        </td>
                        <td>{formatUtcDate(order.placedAt)}</td>
                        <td>{formatRupees(order.totalMinor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No query-matched placed orders yet.</p>
            )}
          </div>
        </section>
      )}
      {promotions && (
        <section
          aria-labelledby="promotions-title"
          className="dashboard-section"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">PROMOTIONS</span>
              <h2 id="promotions-title">Banner status</h2>
            </div>
          </div>
          <div className="metric-grid">
            <MetricCard
              label="Active banners"
              value={promotions.activeBanners}
              detail="Currently enabled"
            />
            <MetricCard
              label="Inactive banners"
              value={promotions.inactiveBanners}
              detail="Currently disabled"
            />
          </div>
          <Suspense fallback={<ChartLoading />}>
            <PromotionStatusChart promotions={promotions} />
          </Suspense>
        </section>
      )}
      <OperationalInsights data={data} />
    </>
  );
}
