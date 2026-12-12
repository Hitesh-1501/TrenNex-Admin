import { createContext, useContext } from 'react';
import type {
  Action,
  Entity,
  MutationRequest,
  MutationResult,
} from '../services/marketing.service';

export type MarketingMarker = {
  owner: string;
  operationId: string;
  entity: Entity;
  action: Action;
  collision?: boolean;
};
export type MarketingRecovery = MarketingMarker | 'corrupt' | 'foreign' | null;
export type MarketingPending = {
  entity: Entity;
  action: Action;
  request: MutationRequest;
};
export type MarketingOperationValue = {
  recovery: MarketingRecovery;
  pending: MarketingPending | null;
  busy: boolean;
  execute: (
    entity: Entity,
    action: Action,
    request: MutationRequest,
  ) => Promise<MutationResult>;
  retry: () => Promise<MutationResult | null>;
  reconcile: () => Promise<{
    state: 'COMMITTED' | 'UNCONFIRMED';
    result?: MutationResult;
  }>;
};
export const MarketingOperationContext =
  createContext<MarketingOperationValue | null>(null);
export function useMarketingOperation() {
  const value = useContext(MarketingOperationContext);
  if (!value) throw new Error('MarketingOperationProvider is required.');
  return value;
}
