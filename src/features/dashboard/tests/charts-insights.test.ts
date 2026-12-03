import { describe, expect, it } from 'vitest';
import { fullResponse } from './fixtures';
import {
  catalogComparison,
  inventoryDistribution,
  orderActivitySeries,
  promotionDistribution,
} from '../utils/chart-data';
import { operationalInsights } from '../utils/operational-insights';

const sections = fullResponse.sections;
const orders = sections.orders!;

describe('scoped chart transformations', () => {
  it('keeps seven UTC buckets chronological, including zero days, and separates window from all-time totals', () => {
    const series = orderActivitySeries(orders, fullResponse.orderActivityRange);
    expect(series?.points).toHaveLength(7);
    expect(series?.points[0]).toEqual({ date: '2026-11-26', count: 0 });
    expect(series?.points[6]).toEqual({ date: '2026-12-02', count: 1 });
    expect(series?.total).toBe(1);
  });

  it('accepts exactly thirty UTC days and rejects missing, duplicate or reordered buckets', () => {
    const start = Date.UTC(2026, 10, 3);
    const activity = Array.from({ length: 30 }, (_, index) => ({
      date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
      count: 0,
    }));
    const range = {
      start: '2026-11-03T00:00:00.000Z',
      endExclusive: '2026-12-03T00:00:00.000Z',
    };
    expect(orderActivitySeries({ ...orders, activity }, range)?.total).toBe(0);
    expect(
      orderActivitySeries({ ...orders, activity: activity.slice(1) }, range),
    ).toBeNull();
    expect(
      orderActivitySeries(
        {
          ...orders,
          activity: [activity[1], activity[0], ...activity.slice(2)],
        },
        range,
      ),
    ).toBeNull();
    expect(
      orderActivitySeries(
        { ...orders, activity },
        { ...range, start: '2026-11-03T05:30:00.000Z' },
      ),
    ).toBeNull();
  });

  it('reconciles exclusive inventory buckets and valid percentages', () => {
    const model = inventoryDistribution(sections.inventory!);
    expect(model?.values.map(({ count }) => count)).toEqual([1, 1, 0, 1]);
    expect(model?.values.map(({ percentage }) => percentage)).toEqual([
      33.3, 33.3, 0, 33.3,
    ]);
    expect(model?.total).toBe(3);
    expect(
      inventoryDistribution({
        ...sections.inventory!,
        totalTrackedVariants: 4,
      }),
    ).toBeNull();
    expect(
      inventoryDistribution({
        ...sections.inventory!,
        totalTrackedVariants: 0,
        inStockCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        unclassifiedCount: 0,
      })?.values.every(({ percentage }) => percentage === null),
    ).toBe(true);
  });

  it('compares independent catalog counts and two banner states', () => {
    expect(
      catalogComparison(sections.catalog!)?.map(({ count }) => count),
    ).toEqual([2, 1, 1, 3]);
    expect(promotionDistribution(sections.promotions!)).toEqual({
      total: 1,
      active: 1,
      inactive: 0,
    });
    expect(
      promotionDistribution({ activeBanners: 0, inactiveBanners: 0 }),
    ).toEqual({ total: 0, active: 0, inactive: 0 });
  });
});

describe('deterministic operational insights', () => {
  it('orders factual observations by priority and never calls placed COD value revenue', () => {
    const insights = operationalInsights({
      ...fullResponse,
      sections: {
        ...sections,
        inventory: {
          ...sections.inventory!,
          outOfStockCount: 1,
          inStockCount: 0,
        },
        promotions: { activeBanners: 0, inactiveBanners: 1 },
      },
    });
    expect(insights.map(({ id }) => id)).toEqual([
      'out-of-stock',
      'unclassified',
      'low-stock',
      'no-active-banners',
      'settlement-unavailable',
    ]);
    expect(insights.map(({ detail }) => detail).join(' ')).toContain(
      'not revenue',
    );
  });

  it('uses only present authorized sections and distinguishes zero window activity', () => {
    expect(
      operationalInsights({
        ...fullResponse,
        sections: { catalog: sections.catalog },
      }),
    ).toEqual([]);
    const zeroOrders = {
      ...orders,
      activity: orders.activity.map((day) => ({ ...day, count: 0 })),
    };
    expect(
      operationalInsights({
        ...fullResponse,
        sections: { orders: zeroOrders },
      }).map(({ id }) => id),
    ).toEqual(['no-orders-in-window', 'settlement-unavailable']);
    expect(operationalInsights({ ...fullResponse, sections: {} })).toEqual([]);
  });
});
