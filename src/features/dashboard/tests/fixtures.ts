import type { AdminSession } from '@/features/authorization';
import type { DashboardResponseV2 } from '../schemas/dashboard.schema';

export const fullSession: AdminSession = {
  schemaVersion: 1,
  uid: 'admin-one',
  role: 'admin',
  scopes: ['catalog', 'inventory', 'orders', 'promotions'],
  grantVersion: 3,
  verifiedAt: 1,
};

export const fullResponse: DashboardResponseV2 = {
  schemaVersion: 2,
  generatedAt: Date.parse('2026-12-02T12:00:00.000Z'),
  timezone: 'UTC',
  currency: 'INR',
  orderActivityRange: {
    start: '2026-11-26T00:00:00.000Z',
    endExclusive: '2026-12-03T00:00:00.000Z',
  },
  sections: {
    catalog: { activeProducts: 2, categories: 1, brands: 1, variants: 3 },
    inventory: {
      lowStockThreshold: 5,
      totalTrackedVariants: 3,
      inStockCount: 1,
      lowStockCount: 1,
      outOfStockCount: 0,
      unclassifiedCount: 1,
      alerts: [
        { variantId: 'variant-one', productId: 'product-one', available: 2 },
      ],
    },
    orders: {
      totalPlacedOrders: 1,
      cancelledOrders: 0,
      nonCancelledOrders: 1,
      cohortIntegrity: 'QUERY_MATCHED_UNVERIFIED',
      activity: Array.from({ length: 7 }, (_, index) => ({
        date: new Date(Date.UTC(2026, 10, 26 + index))
          .toISOString()
          .slice(0, 10),
        count: index === 6 ? 1 : 0,
      })),
      placedOrderValue: {
        available: false,
        reason: 'UNVERIFIED_ORDER_INTEGRITY',
      },
      nonCancelledOrderValue: {
        available: false,
        reason: 'UNVERIFIED_ORDER_INTEGRITY',
      },
      collectedPaymentValue: {
        available: false,
        reason: 'NO_SETTLEMENT_LEDGER',
      },
      recent: [
        {
          orderId: 'order-one',
          status: 'CONFIRMED',
          placedAt: '2026-12-02T10:00:00.000Z',
          totalMinor: 12345,
        },
      ],
    },
    promotions: { activeBanners: 1, inactiveBanners: 0 },
  },
};
