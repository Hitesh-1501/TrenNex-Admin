import type { DashboardResponse } from '../schemas/dashboard.schema';

type Sections = DashboardResponse['sections'];
type Orders = NonNullable<Sections['orders']>;
type Inventory = NonNullable<Sections['inventory']>;
type Catalog = NonNullable<Sections['catalog']>;
type Promotions = NonNullable<Sections['promotions']>;

const validCount = (value: number) => Number.isSafeInteger(value) && value >= 0;
const dayMs = 86_400_000;

/** The server supplies one UTC bucket per calendar day, oldest first. */
export function orderActivitySeries(
  orders: Orders,
  range: DashboardResponse['orderActivityRange'],
) {
  if (orders.activity === null || orders.totalPlacedOrders === null)
    return null;
  const activity = orders.activity;
  const start = Date.parse(range.start);
  const end = Date.parse(range.endExclusive);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start % dayMs !== 0 ||
    end % dayMs !== 0 ||
    end - start !== activity.length * dayMs ||
    ![7, 30].includes(activity.length)
  )
    return null;
  const points = activity.map((day, index) => ({
    date: new Date(start + index * dayMs).toISOString().slice(0, 10),
    count: day.count,
  }));
  if (
    points.some(
      (point, index) =>
        point.date !== activity[index].date || !validCount(point.count),
    )
  )
    return null;
  const total = points.reduce((sum, point) => sum + point.count, 0);
  if (!Number.isSafeInteger(total) || total > orders.totalPlacedOrders)
    return null;
  return { points, total };
}

export function inventoryDistribution(inventory: Inventory) {
  const {
    totalTrackedVariants: total,
    inStockCount,
    lowStockCount,
    outOfStockCount,
    unclassifiedCount,
  } = inventory;
  if (
    ![
      total,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      unclassifiedCount,
    ].every(validCount) ||
    inStockCount + lowStockCount + outOfStockCount + unclassifiedCount !== total
  )
    return null;
  // C3.1 defines inStock as available > threshold; lowStock is 1..threshold.
  const values = [
    { name: 'Healthy stock', count: inStockCount, color: 'var(--success)' },
    { name: 'Low stock', count: lowStockCount, color: 'var(--warning)' },
    { name: 'Out of stock', count: outOfStockCount, color: 'var(--danger)' },
    {
      name: 'Unclassified',
      count: unclassifiedCount,
      color: 'var(--muted-stone)',
    },
  ];
  return {
    total,
    values: values.map((item) => ({
      ...item,
      percentage:
        total === 0 ? null : Math.round((item.count / total) * 1000) / 10,
    })),
  };
}

export function catalogComparison(catalog: Catalog) {
  const values = [
    { name: 'Active products', count: catalog.activeProducts },
    { name: 'Active categories', count: catalog.categories },
    { name: 'Active brands', count: catalog.brands },
    { name: 'All variants', count: catalog.variants },
  ];
  return values.every((item) => validCount(item.count)) ? values : null;
}

export function promotionDistribution(promotions: Promotions) {
  if (
    !validCount(promotions.activeBanners) ||
    !validCount(promotions.inactiveBanners)
  )
    return null;
  const total = promotions.activeBanners + promotions.inactiveBanners;
  return Number.isSafeInteger(total)
    ? {
        total,
        active: promotions.activeBanners,
        inactive: promotions.inactiveBanners,
      }
    : null;
}
