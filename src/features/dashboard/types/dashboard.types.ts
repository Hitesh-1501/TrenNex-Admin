import type { DashboardResponse } from '../schemas/dashboard.schema';

export type DashboardOptions = Readonly<{
  days: 7 | 30;
  lowStockThreshold: number;
}>;
export type DashboardSection = keyof DashboardResponse['sections'];
export type DashboardFailureKind =
  | 'expired'
  | 'denied'
  | 'invalid-argument'
  | 'offline'
  | 'unavailable'
  | 'invalid-response';

export class DashboardFailure extends Error {
  constructor(readonly kind: DashboardFailureKind) {
    super('Dashboard data is unavailable.');
  }
}
