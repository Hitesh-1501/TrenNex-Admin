import type { AdminSession } from '@/features/authorization';
import type {
  DashboardOptions,
  DashboardSection,
} from '../types/dashboard.types';
import type { DashboardResponse } from '../schemas/dashboard.schema';
import { orderActivitySeries } from './chart-data';

export const dashboardScopes = [
  'catalog',
  'inventory',
  'orders',
  'promotions',
] as const;
export const dashboardDefaults: DashboardOptions = {
  days: 7,
  lowStockThreshold: 5,
};

export function permittedSections(session: AdminSession): DashboardSection[] {
  return dashboardScopes.filter((scope) => session.scopes.includes(scope));
}

export function dashboardIdentity(
  session: AdminSession,
  environment: string,
  options: DashboardOptions,
) {
  return [
    'adminDashboard',
    environment,
    session.uid,
    session.grantVersion,
    [...session.scopes].sort().join(','),
    options.days,
    options.lowStockThreshold,
  ] as const;
}

export function validateDashboardSections(
  response: DashboardResponse,
  session: AdminSession,
  options: DashboardOptions,
): boolean {
  const expected = permittedSections(session);
  const actual = Object.keys(response.sections).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...expected].sort()))
    return false;
  if (
    response.sections.inventory?.lowStockThreshold !== undefined &&
    response.sections.inventory.lowStockThreshold !== options.lowStockThreshold
  )
    return false;
  if (
    response.sections.orders?.activity != null &&
    response.sections.orders.activity.length !== options.days
  )
    return false;
  if (
    response.sections.orders &&
    response.sections.orders.activity !== null &&
    !orderActivitySeries(response.sections.orders, response.orderActivityRange)
  )
    return false;
  if (
    response.sections.orders &&
    response.sections.orders.totalPlacedOrders !== null &&
    response.sections.orders.cancelledOrders !== null &&
    response.sections.orders.nonCancelledOrders !== null &&
    response.sections.orders.cancelledOrders +
      response.sections.orders.nonCancelledOrders !==
      response.sections.orders.totalPlacedOrders
  )
    return false;
  if (response.sections.inventory) {
    const {
      totalTrackedVariants,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      unclassifiedCount,
    } = response.sections.inventory;
    if (
      totalTrackedVariants !==
      inStockCount + lowStockCount + outOfStockCount + unclassifiedCount
    )
      return false;
  }
  return (
    Date.parse(response.orderActivityRange.start) <
    Date.parse(response.orderActivityRange.endExclusive)
  );
}

const moneyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});
export function formatRupees(minor: number | null | undefined): string {
  return minor === null ||
    minor === undefined ||
    !Number.isSafeInteger(minor) ||
    minor < 0
    ? 'Unavailable'
    : moneyFormatter.format(minor / 100);
}

export function formatUtcDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date);
}

export function formatUtcTimestamp(value: number): string {
  if (!Number.isSafeInteger(value) || value <= 0) return 'Unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(new Date(value));
}
