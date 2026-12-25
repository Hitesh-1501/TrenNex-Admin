import { createContext, useContext } from 'react';
import type { OrderAttempt } from '../utils/order-attempt';
import type { OrderAction } from '../schemas/orders.schema';
import type { OrderResolutionRequest } from '../schemas/orders.schema';

export type OperationPhase =
  | 'submitting'
  | 'unconfirmed'
  | 'reconciling'
  | 'committed'
  | 'committed-refresh-failed'
  | 'rejected'
  | 'authorization-unavailable';

export type OrderOperation = Readonly<{
  actorUid: string;
  grantVersion: number;
  scopes: string;
  attempt: OrderAttempt;
  restored: boolean;
  refreshed: boolean;
  phase: OperationPhase;
  message: string;
}>;

export type OrderOperationValue = {
  entries: Readonly<Record<string, OrderOperation>>;
  journalIssue: boolean;
  start: (
    orderId: string,
    expectedRevision: number,
    action?: OrderAction | OrderResolutionRequest['action'],
    details?: {
      reasonCode?: string;
      disposition?: 'RESTOCKABLE' | 'NON_RESTOCKABLE';
    },
  ) => Promise<void>;
  reconcile: (orderId: string) => Promise<void>;
  retry: (orderId: string) => Promise<void>;
  dismiss: (orderId: string) => void;
};

export const OrderOperationContext = createContext<OrderOperationValue | null>(
  null,
);

export function useOrderOperations() {
  const value = useContext(OrderOperationContext);
  if (!value) throw new Error('Order operation context is unavailable.');
  return value;
}
