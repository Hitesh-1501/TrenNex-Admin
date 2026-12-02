import type { DashboardResponse } from '../schemas/dashboard.schema';
import { orderActivitySeries } from './chart-data';

export type OperationalInsight = Readonly<{
  id: string;
  tone: 'danger' | 'warning' | 'neutral';
  title: string;
  detail: string;
  priority: number;
}>;

/** Factual, scope-limited observations from one validated response. */
export function operationalInsights(
  data: DashboardResponse,
): OperationalInsight[] {
  const found: OperationalInsight[] = [];
  const { inventory, orders, promotions } = data.sections;
  if (inventory) {
    if (inventory.outOfStockCount > 0)
      found.push({
        id: 'out-of-stock',
        tone: 'danger',
        title: `${inventory.outOfStockCount} out-of-stock ${inventory.outOfStockCount === 1 ? 'variant' : 'variants'}`,
        detail: 'These tracked variants have zero available units.',
        priority: 10,
      });
    if (inventory.unclassifiedCount > 0)
      found.push({
        id: 'unclassified',
        tone: 'warning',
        title: `${inventory.unclassifiedCount} inventory ${inventory.unclassifiedCount === 1 ? 'record needs' : 'records need'} review`,
        detail:
          'Availability is missing or outside the supported stock buckets.',
        priority: 20,
      });
    if (inventory.lowStockCount > 0)
      found.push({
        id: 'low-stock',
        tone: 'warning',
        title: `${inventory.lowStockCount} low-stock ${inventory.lowStockCount === 1 ? 'variant' : 'variants'}`,
        detail: `Available units are between 1 and the selected threshold of ${inventory.lowStockThreshold}.`,
        priority: 30,
      });
  }
  if (orders) {
    const activity = orderActivitySeries(orders, data.orderActivityRange);
    if (activity?.total === 0)
      found.push({
        id: 'no-orders-in-window',
        tone: 'neutral',
        title: 'No confirmed orders in the selected window',
        detail:
          'This describes the selected UTC dates only; all-time totals may differ.',
        priority: 50,
      });
    if (!orders.collectedPaymentValue.available)
      found.push({
        id: 'settlement-unavailable',
        tone: 'neutral',
        title: 'Collected payment value unavailable',
        detail:
          'No authoritative settlement ledger is connected. Placed COD order value is not revenue.',
        priority: 70,
      });
  }
  if (promotions?.activeBanners === 0)
    found.push({
      id: 'no-active-banners',
      tone: 'neutral',
      title: 'No active banners',
      detail: 'The banner collection currently has no active records.',
      priority: 60,
    });
  return found.sort((a, b) => a.priority - b.priority);
}
