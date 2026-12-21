import type { AdminSession } from '@/features/authorization';
import type { OrderListRequest } from '../schemas/orders.schema';

/** Only administrator identity and non-PII order coordinates enter cache keys. */
export function orderKey(
  session: Pick<AdminSession, 'uid' | 'grantVersion' | 'scopes'>,
  project: string,
  kind: 'list' | 'detail' | 'events',
  value: Omit<OrderListRequest, 'cursor'> | string,
) {
  return [
    'adminOrders',
    project,
    session.uid,
    session.grantVersion,
    [...session.scopes].sort().join(','),
    kind,
    value,
  ] as const;
}
