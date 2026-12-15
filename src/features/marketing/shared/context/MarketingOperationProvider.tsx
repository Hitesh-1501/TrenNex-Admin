import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuthorization, type AdminSession } from '@/features/authorization';
import { CatalogFailure, catalogOwner } from '@/lib/catalog/catalog';
import {
  mutateMarketing,
  reconcileMarketing,
} from '../services/marketing.service';
import {
  MarketingOperationContext,
  type MarketingOperationValue,
  type MarketingPending,
  type MarketingRecovery,
} from './marketing-operation-context';
import { hasOtherMarketingRecovery } from '../utils/marketing-recovery-lock';

const KEY = 'trennex.marketing.operation.v1';
const markerSchema = z.strictObject({
  owner: z.string().min(1).max(300),
  operationId: z.uuid(),
  entity: z.enum(['campaign', 'coupon', 'section']),
  action: z.enum([
    'SAVE',
    'CREATE',
    'UPDATE',
    'PUBLISH',
    'SET_ACTIVE',
    'ARCHIVE',
  ]),
  collision: z.boolean().optional(),
});
function read(owner: string): MarketingRecovery {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = markerSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return 'corrupt';
    return parsed.data.owner === owner ? parsed.data : 'foreign';
  } catch {
    return 'corrupt';
  }
}
function clear(owner: string, operationId: string) {
  const value = read(owner);
  if (
    value &&
    value !== 'corrupt' &&
    value !== 'foreign' &&
    value.operationId === operationId
  )
    sessionStorage.removeItem(KEY);
}
export function MarketingOperationProvider({
  session,
  children,
}: {
  session: AdminSession;
  children: ReactNode;
}) {
  const owner = catalogOwner(session);
  const client = useQueryClient();
  const { failClosed } = useAuthorization();
  const [recovery, setRecovery] = useState<MarketingRecovery>(() =>
    read(owner),
  );
  const [pending, setPending] = useState<MarketingPending | null>(null);
  const [busy, setBusy] = useState(false);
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
  const execute: MarketingOperationValue['execute'] = async (
    entity,
    action,
    request,
  ) => {
    if (hasOtherMarketingRecovery('marketing'))
      throw new Error('Reconcile the previous banner operation first.');
    if (busyRef.current)
      throw new Error('A marketing operation is already running.');
    const current = read(owner);
    const same =
      pending &&
      pending.entity === entity &&
      pending.action === action &&
      JSON.stringify(pending.request) === JSON.stringify(request) &&
      current &&
      current !== 'corrupt' &&
      current !== 'foreign' &&
      current.operationId === request.operationId &&
      !current.collision;
    if (current && !same)
      throw new Error('Reconcile the previous marketing operation first.');
    if (!current)
      sessionStorage.setItem(
        KEY,
        JSON.stringify(
          markerSchema.parse({
            owner,
            operationId: request.operationId,
            entity,
            action,
          }),
        ),
      );
    busyRef.current = true;
    setBusy(true);
    setRecovery(read(owner));
    setPending({ entity, action, request });
    try {
      const result = await mutateMarketing(entity, action, request);
      if (!alive.current) throw new CatalogFailure('uncertain');
      clear(owner, request.operationId);
      setRecovery(null);
      setPending(null);
      await invalidate();
      return result;
    } catch (error) {
      if (
        error instanceof CatalogFailure &&
        (error.kind === 'denied' || error.kind === 'expired')
      )
        failClosed(error.kind);
      if (error instanceof CatalogFailure && error.kind === 'duplicate') {
        const value = read(owner);
        if (value && value !== 'corrupt' && value !== 'foreign') {
          sessionStorage.setItem(
            KEY,
            JSON.stringify({ ...value, collision: true }),
          );
          setRecovery(read(owner));
          setPending(null);
        }
      }
      const uncertain =
        !(error instanceof CatalogFailure) ||
        [
          'uncertain',
          'offline',
          'invalid-response',
          'duplicate',
          'recovery-expired',
        ].includes(error.kind);
      if (!uncertain && alive.current) {
        clear(owner, request.operationId);
        setRecovery(null);
        setPending(null);
      }
      throw error;
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const retry: MarketingOperationValue['retry'] = () =>
    pending
      ? execute(pending.entity, pending.action, pending.request)
      : Promise.resolve(null);
  const reconcile: MarketingOperationValue['reconcile'] = async () => {
    const current = read(owner);
    if (
      !current ||
      current === 'corrupt' ||
      current === 'foreign' ||
      current.collision
    )
      throw new Error('Keep this operation ID for operator reconciliation.');
    if (busyRef.current)
      throw new Error('A marketing operation is already running.');
    busyRef.current = true;
    setBusy(true);
    try {
      const response = await reconcileMarketing(current.operationId);
      if (response.result.operationId !== current.operationId)
        throw new CatalogFailure('invalid-response');
      if (response.result.state === 'RECOVERY_EXPIRED') {
        if (current.entity !== 'coupon' || current.action !== 'CREATE')
          throw new CatalogFailure('invalid-response');
        if (alive.current) {
          clear(owner, current.operationId);
          setRecovery(null);
          setPending(null);
          await invalidate();
        }
        return {
          state: 'RECOVERY_EXPIRED',
          coupon: response.result.result.coupon,
        };
      }
      if (response.result.state === 'COMMITTED') {
        const result = response.result.result;
        const valid =
          (current.entity === 'campaign' && 'campaign' in result) ||
          (current.entity === 'coupon' &&
            'coupon' in result &&
            (current.action !== 'CREATE' || 'code' in result)) ||
          (current.entity === 'section' && 'section' in result);
        if (!valid) throw new CatalogFailure('invalid-response');
        if (alive.current) {
          clear(owner, current.operationId);
          setRecovery(null);
          setPending(null);
          await invalidate();
        }
        return { state: 'COMMITTED', result };
      }
      return { state: 'UNCONFIRMED' };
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
    <MarketingOperationContext.Provider
      value={{ recovery, pending, busy, execute, retry, reconcile }}
    >
      {children}
    </MarketingOperationContext.Provider>
  );
}
