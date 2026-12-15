import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthorization, type AdminSession } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  BannerOperationContext,
  type BannerOperationValue,
  type Pending,
  type Action,
  type Request,
} from './banner-operation-context';
import {
  archiveBanner,
  publishBanner,
  reconcileBannerOperation,
  saveBanner,
  setBannerActive,
  type SaveBanner,
  type TransitionBanner,
} from '../services/banner.service';
import {
  clearRecovery,
  markCollision,
  readRecovery,
  rememberRecovery,
  type RecoveryState,
} from '../utils/banner-recovery';
import { hasOtherMarketingRecovery } from '../../shared/utils/marketing-recovery-lock';

export function BannerOperationProvider({
  session,
  children,
}: {
  session: AdminSession;
  children: ReactNode;
}) {
  const owner = catalogOwner(session);
  const { failClosed } = useAuthorization();
  const client = useQueryClient();
  const [recovery, setRecovery] = useState<RecoveryState>(() =>
    readRecovery(owner),
  );
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const busyRef = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['adminMarketing'] }),
      client.invalidateQueries({ queryKey: ['adminDashboard'] }),
    ]);
  };
  const call = (action: Action, request: Request) => {
    if (action === 'SAVE') return saveBanner(request as SaveBanner);
    if (action === 'PUBLISH') return publishBanner(request as TransitionBanner);
    if (action === 'SET_ACTIVE')
      return setBannerActive(request as TransitionBanner);
    return archiveBanner(request as TransitionBanner);
  };
  const execute: BannerOperationValue['execute'] = async (action, request) => {
    if (hasOtherMarketingRecovery('banner'))
      throw new Error('Reconcile the previous marketing operation first.');
    if (busyRef.current)
      throw new Error('A banner operation is already running.');
    const current = readRecovery(owner);
    const same =
      pending &&
      pending.action === action &&
      JSON.stringify(pending.request) === JSON.stringify(request) &&
      current &&
      current !== 'corrupt' &&
      current !== 'foreign' &&
      current.operationId === request.operationId;
    if (current && !same)
      throw new Error('Reconcile the previous banner operation first.');
    if (!current) rememberRecovery(owner, request.operationId, action);
    busyRef.current = true;
    setBusy(true);
    setRecovery(readRecovery(owner));
    setPending({ action, request });
    try {
      const response = await call(action, request);
      if (!alive.current) throw new CatalogFailure('uncertain');
      clearRecovery(owner, request.operationId);
      setRecovery(null);
      setPending(null);
      await invalidate();
      return response.result.banner;
    } catch (error) {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      if (error instanceof CatalogFailure && error.kind === 'duplicate') {
        markCollision(owner, request.operationId);
        if (alive.current) {
          setRecovery(readRecovery(owner));
          setPending(null);
        }
      }
      const uncertain =
        !(error instanceof CatalogFailure) ||
        ['uncertain', 'offline', 'invalid-response', 'duplicate'].includes(
          error.kind,
        );
      if (!uncertain && alive.current) {
        clearRecovery(owner, request.operationId);
        setRecovery(null);
        setPending(null);
      }
      throw error;
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const retry: BannerOperationValue['retry'] = () =>
    pending ? execute(pending.action, pending.request) : Promise.resolve(null);
  const reconcile: BannerOperationValue['reconcile'] = async () => {
    const current = readRecovery(owner);
    if (!current || current === 'corrupt' || current === 'foreign')
      throw new Error('No recoverable operation is available for this grant.');
    if (current.collision)
      throw new Error(
        'This operation ID was reused with a different request. Keep the ID for operator reconciliation.',
      );
    if (busyRef.current) throw new Error('An operation is already running.');
    busyRef.current = true;
    setBusy(true);
    try {
      const response = await reconcileBannerOperation(current.operationId);
      if (!alive.current) return response.result.state;
      if (response.result.state === 'COMMITTED') {
        clearRecovery(owner, current.operationId);
        setRecovery(null);
        setPending(null);
        await invalidate();
      }
      return response.result.state;
    } catch (error) {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      throw error;
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <BannerOperationContext.Provider
      value={{ recovery, busy, pending, execute, retry, reconcile }}
    >
      {children}
    </BannerOperationContext.Provider>
  );
}
