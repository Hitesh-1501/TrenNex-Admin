import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardResponse } from '../../schemas/dashboard.schema';
import {
  catalogComparison,
  inventoryDistribution,
  orderActivitySeries,
  promotionDistribution,
} from '../../utils/chart-data';

type Sections = DashboardResponse['sections'];

function ChartSurface({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="surface dashboard-chart">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Unavailable() {
  return (
    <p className="dashboard-chart-state">
      Chart data is unavailable or inconsistent.
    </p>
  );
}

export function OrderActivityChart({
  orders,
  range,
}: {
  orders: NonNullable<Sections['orders']>;
  range: DashboardResponse['orderActivityRange'];
}) {
  const series = orderActivitySeries(orders, range);
  return (
    <ChartSurface title="Confirmed order activity (UTC)">
      {!series ? (
        <Unavailable />
      ) : (
        <>
          <p className="dashboard-chart-summary">
            {series.total} confirmed orders in this {series.points.length}-day
            window. All-time totals are shown above.
          </p>
          {series.total === 0 ? (
            <p className="dashboard-chart-state">
              No confirmed orders in the selected window.
            </p>
          ) : (
            <div
              className="dashboard-chart-plot"
              role="img"
              aria-label={`Daily confirmed order counts across ${series.points.length} UTC days`}
            >
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={series.points}
                  margin={{ top: 8, right: 12, bottom: 20, left: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--warm-stone)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) => value.slice(5)}
                    interval={series.points.length === 30 ? 4 : 0}
                    angle={series.points.length === 30 ? -35 : 0}
                    textAnchor={series.points.length === 30 ? 'end' : 'middle'}
                    tick={{ fontSize: 11 }}
                    label={{
                      value: 'UTC date',
                      position: 'insideBottom',
                      offset: -16,
                    }}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={36}
                    tick={{ fontSize: 11 }}
                    label={{
                      value: 'Orders',
                      angle: -90,
                      position: 'insideLeft',
                    }}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `${value} confirmed orders`,
                      'Count',
                    ]}
                    labelFormatter={(label) => `${label} UTC`}
                  />
                  <Bar
                    dataKey="count"
                    fill="var(--burnished-copper)"
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <details className="dashboard-chart-data">
            <summary>View daily counts as a table</summary>
            <div
              className="table-scroll"
              role="region"
              aria-label="Daily order activity"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Date (UTC)</th>
                    <th scope="col">Confirmed orders</th>
                  </tr>
                </thead>
                <tbody>
                  {series.points.map((point) => (
                    <tr key={point.date}>
                      <td>{point.date}</td>
                      <td>{point.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </ChartSurface>
  );
}

export function InventoryHealthChart({
  inventory,
}: {
  inventory: NonNullable<Sections['inventory']>;
}) {
  const distribution = inventoryDistribution(inventory);
  return (
    <ChartSurface title="Inventory health">
      {!distribution ? (
        <Unavailable />
      ) : distribution.total === 0 ? (
        <p className="dashboard-chart-state">
          No tracked variants. Percentages are unavailable.
        </p>
      ) : (
        <>
          <p className="dashboard-chart-summary">
            {distribution.total} tracked variants. Categories are exclusive and
            reconcile to this total.
          </p>
          <div className="dashboard-chart-compact">
            <div
              className="dashboard-chart-plot"
              role="img"
              aria-label="Inventory health distribution"
            >
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={distribution.values}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={82}
                    isAnimationActive={false}
                  >
                    {distribution.values.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} variants`, 'Count']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="dashboard-chart-legend">
              {distribution.values.map((item) => (
                <li key={item.name}>
                  <span
                    className="dashboard-chart-swatch"
                    style={{ background: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.name}</span>
                  <strong>
                    {item.count} ({item.percentage}%)
                  </strong>
                </li>
              ))}
            </ul>
          </div>
          <p className="dashboard-chart-footnote">
            Healthy: above {inventory.lowStockThreshold} units. Low: 1–
            {inventory.lowStockThreshold}. Out: zero. Unclassified: missing or
            invalid availability.
          </p>
        </>
      )}
    </ChartSurface>
  );
}

export function CatalogCompositionChart({
  catalog,
}: {
  catalog: NonNullable<Sections['catalog']>;
}) {
  const values = catalogComparison(catalog);
  return (
    <ChartSurface title="Catalog counts">
      {!values ? (
        <Unavailable />
      ) : values.every((item) => item.count === 0) ? (
        <p className="dashboard-chart-state">
          No catalog records in these categories.
        </p>
      ) : (
        <>
          <p className="dashboard-chart-summary">
            Independent counts; these are not parts of one total.
          </p>
          <div
            className="dashboard-chart-plot"
            role="img"
            aria-label="Catalog count comparison"
          >
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={values}
                layout="vertical"
                margin={{ left: 10, right: 20 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--warm-stone)" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={115}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip formatter={(value) => [`${value}`, 'Count']} />
                <Bar
                  dataKey="count"
                  fill="var(--burnished-copper)"
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="dashboard-chart-legend">
            {values.map((item) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <strong>{item.count}</strong>
              </li>
            ))}
          </ul>
          <p className="dashboard-chart-footnote">
            All variants includes inactive variants.
          </p>
        </>
      )}
    </ChartSurface>
  );
}

export function PromotionStatusChart({
  promotions,
}: {
  promotions: NonNullable<Sections['promotions']>;
}) {
  const values = promotionDistribution(promotions);
  return (
    <ChartSurface title="Banner activation status">
      {!values ? (
        <Unavailable />
      ) : values.total === 0 ? (
        <p className="dashboard-chart-state">No banner records.</p>
      ) : (
        <>
          <p className="dashboard-chart-summary">
            {values.total} banner records. Activation status only.
          </p>
          <div
            className="dashboard-chart-plot dashboard-chart-short"
            role="img"
            aria-label="Active and inactive banner counts"
          >
            <ResponsiveContainer width="100%" height={100}>
              <BarChart
                data={[
                  {
                    name: 'Banners',
                    active: values.active,
                    inactive: values.inactive,
                  },
                ]}
                layout="vertical"
                margin={{ left: 0, right: 12 }}
              >
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={66} />
                <Tooltip
                  formatter={(value, name) => [
                    `${value}`,
                    name === 'active' ? 'Active' : 'Inactive',
                  ]}
                />
                <Bar
                  dataKey="active"
                  stackId="banners"
                  fill="var(--success)"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="inactive"
                  stackId="banners"
                  fill="var(--muted-stone)"
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="dashboard-chart-legend">
            <li>
              <span>Active</span>
              <strong>{values.active}</strong>
            </li>
            <li>
              <span>Inactive</span>
              <strong>{values.inactive}</strong>
            </li>
          </ul>
        </>
      )}
    </ChartSurface>
  );
}
