import { createContext } from 'react';
import type { ManagedBanner } from '../schemas/banner.schema';
import type { SaveBanner, TransitionBanner } from '../services/banner.service';
import type { BannerMarker, RecoveryState } from '../utils/banner-recovery';

export type Action = BannerMarker['action'];
export type Request = SaveBanner | TransitionBanner;
export type Pending = { action: Action; request: Request };
export type BannerOperationValue = {
  recovery: RecoveryState;
  busy: boolean;
  pending: Pending | null;
  execute: (action: Action, request: Request) => Promise<ManagedBanner>;
  retry: () => Promise<ManagedBanner | null>;
  reconcile: () => Promise<'COMMITTED' | 'UNCONFIRMED'>;
};
export const BannerOperationContext =
  createContext<BannerOperationValue | null>(null);
