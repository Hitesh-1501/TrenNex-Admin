import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import { STAGING_PROJECT_ID } from '@/config/environment';
import {
  getOrder,
  OrderFailure,
  reconcileOrderOperation,
  transitionOrder,
  resolveOrder,
  reconcileOrderResolution,
} from '../services/orders.service';
import {
  applyOrderRecovery,
  beginOrderAttempt,
  isResolution,
} from '../utils/order-attempt';
import { orderKey } from '../utils/order-keys';
import {
  orderActionLabel,
  orderActionStatus,
  orderHasReached,
  resolutionActionLabel,
} from '../utils/order-view';
import {
  ORDER_JOURNAL_LIMIT,
  ORDER_JOURNAL_PREFIX,
  createOrderJournal,
  hasExactOrderJournal,
  journalForAttempt,
  readOrderJournal,
  removeOrderJournal,
  requestFromJournal,
} from '../utils/order-recovery-journal';
import {
  orderResolutionRequestSchema,
  orderTransitionRequestSchema,
} from '../schemas/orders.schema';
import {
  OrderOperationContext,
  type OrderOperation,
  type OrderOperationValue,
} from './order-operation-context';

const scopesKey = (scopes: readonly string[]) => [...scopes].sort().join(',');
const actionLabel = (
  action:
    | Parameters<typeof resolutionActionLabel>[0]
    | Parameters<typeof orderActionLabel>[0],
) =>
  [
    'CANCEL_ORDER',
    'APPROVE_RETURN',
    'REJECT_RETURN',
    'CONFIRM_RETURN',
  ].includes(action)
    ? resolutionActionLabel(
        action as Parameters<typeof resolutionActionLabel>[0],
      )
    : orderActionLabel(action as Parameters<typeof orderActionLabel>[0]);
function reached(
  status: string,
  returnState: string | undefined,
  request: ReturnType<typeof requestFromJournal>,
) {
  if (!isResolution(request))
    return orderHasReached(
      status as Parameters<typeof orderHasReached>[0],
      request.action,
    );
  return request.action === 'CANCEL_ORDER'
    ? status === 'CANCELLED'
    : status === 'DELIVERED' &&
        returnState ===
          (
            {
              APPROVE_RETURN: 'APPROVED',
              REJECT_RETURN: 'REJECTED',
              CONFIRM_RETURN: 'RECEIVED',
            } as const
          )[request.action];
}
function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Memory-only ownership. Unresolved operations are never evicted to make room. */
export function OrderOperationProvider({ children }: { children: ReactNode }) {
  const { session: identity } = useAuth();
  const { state, failClosed } = useAuthorization();
  const client = useQueryClient();
  const actor = identity.user?.uid ?? null;
  const session =
    state.status === 'authorized' &&
    state.session.uid === actor &&
    state.session.scopes.includes('orders')
      ? state.session
      : null;
  const current = useRef({ actor, session });
  const sessionUid = session?.uid ?? null;
  const sessionGrantVersion = session?.grantVersion ?? null;
  useLayoutEffect(() => {
    current.current = { actor, session };
  }, [actor, session]);
  const [entries, setEntries] = useState<Record<string, OrderOperation>>({});
  const [journalIssue, setJournalIssue] = useState(false);
  const entriesRef = useRef(entries);
  const busy = useRef(new Set<string>());
  const alive = useRef(true);
  const lastActor = useRef(actor);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (lastActor.current !== actor) {
      lastActor.current = actor;
      entriesRef.current = {};
      setEntries({});
    }
  }, [actor]);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const now = current.current.session;
      if (
        !now ||
        now.uid !== sessionUid ||
        now.grantVersion !== sessionGrantVersion
      )
        return;
      const storage = browserStorage();
      const read = storage
        ? readOrderJournal(storage)
        : { entries: [], issue: true };
      if (read.issue) {
        setJournalIssue(true);
        return;
      }
      const next = { ...entriesRef.current };
      let changed = false;
      for (const item of read.entries) {
        if (item.actorUid !== now.uid) continue;
        const storedRequest = requestFromJournal(item);
        const existing = next[storedRequest.orderId];
        if (existing) {
          if (
            existing.attempt.request.operationId !== storedRequest.operationId
          ) {
            setJournalIssue(true);
            return;
          }
          continue;
        }
        next[storedRequest.orderId] = {
          actorUid: item.actorUid,
          grantVersion: item.grantVersion,
          scopes: '',
          attempt: beginOrderAttempt(storedRequest),
          restored: true,
          refreshed: false,
          phase: 'unconfirmed',
          message:
            'A previous order transition needs a trusted status check. Restored attempts cannot be retried.',
        };
        changed = true;
      }
      if (changed) {
        entriesRef.current = next;
        setEntries(next);
      }
      setJournalIssue(false);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionUid, sessionGrantVersion]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(ORDER_JOURNAL_PREFIX)) {
        const now = current.current.session;
        if (!now) return;
        const storage = browserStorage();
        const read = storage
          ? readOrderJournal(storage)
          : { entries: [], issue: true };
        if (read.issue) {
          setJournalIssue(true);
          return;
        }
        const next = { ...entriesRef.current };
        for (const item of read.entries) {
          if (item.actorUid !== now.uid) continue;
          const storedRequest = requestFromJournal(item);
          const existing = next[storedRequest.orderId];
          if (
            existing &&
            existing.attempt.request.operationId !== storedRequest.operationId
          ) {
            setJournalIssue(true);
            return;
          }
          if (!existing)
            next[storedRequest.orderId] = {
              actorUid: item.actorUid,
              grantVersion: item.grantVersion,
              scopes: '',
              attempt: beginOrderAttempt(storedRequest),
              restored: true,
              refreshed: false,
              phase: 'unconfirmed',
              message:
                'Another tab recorded an order transition. Check its trusted status before another action.',
            };
        }
        entriesRef.current = next;
        setEntries(next);
        setJournalIssue(false);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    const next = { ...entriesRef.current };
    let changed = false;
    for (const [id, entry] of Object.entries(next)) {
      if (entry.phase === 'submitting' || entry.phase === 'reconciling') {
        if (
          !session ||
          session.uid !== entry.actorUid ||
          session.grantVersion !== entry.grantVersion
        ) {
          next[id] = {
            ...entry,
            phase: 'unconfirmed',
            message: 'The operation outcome needs a trusted status check.',
          };
          changed = true;
        }
      }
    }
    if (changed) {
      entriesRef.current = next;
      setEntries(next);
    }
  }, [session]);

  function update(orderId: string, entry: OrderOperation | null) {
    if (
      !alive.current ||
      current.current.actor !== (entry?.actorUid ?? current.current.actor)
    )
      return;
    const next = { ...entriesRef.current };
    if (entry) next[orderId] = entry;
    else delete next[orderId];
    entriesRef.current = next;
    setEntries(next);
  }
  function active(entry: OrderOperation, exactGrant: boolean) {
    const now = current.current.session;
    return Boolean(
      now &&
      now.uid === entry.actorUid &&
      (exactGrant
        ? now.grantVersion === entry.grantVersion &&
          scopesKey(now.scopes) === entry.scopes
        : now.grantVersion >= entry.grantVersion),
    );
  }
  async function refresh(entry: OrderOperation) {
    const now = current.current.session;
    if (!now || !active(entry, false)) return false;
    const request = entry.attempt.request;
    const prefix = [
      'adminOrders',
      STAGING_PROJECT_ID,
      now.uid,
      now.grantVersion,
    ];
    client.removeQueries({
      predicate: (query) =>
        query.queryKey
          .slice(0, 4)
          .every((value, index) => value === prefix[index]) &&
        query.queryKey[5] === 'list',
    });
    try {
      await client.invalidateQueries({
        queryKey: orderKey(now, STAGING_PROJECT_ID, 'events', request.orderId),
        exact: true,
      });
      const detail = await client.fetchQuery({
        queryKey: orderKey(now, STAGING_PROJECT_ID, 'detail', request.orderId),
        queryFn: ({ signal }) => getOrder(request.orderId, signal),
        staleTime: 0,
        retry: false,
      });
      if (!active(entry, false)) return false;
      if (
        !reached(
          detail.result.order.status,
          detail.result.order.returnRequest?.state,
          request,
        ) ||
        detail.result.order.revision < request.expectedRevision + 1
      )
        throw new OrderFailure('invalid-response');
      const storage = browserStorage();
      setJournalIssue(
        !storage ||
          !removeOrderJournal(storage, request.operationId) ||
          readOrderJournal(storage).issue,
      );
      if (active(entry, false))
        update(request.orderId, {
          ...entry,
          phase: 'committed',
          refreshed: true,
          message: `${actionLabel(request.action)} confirmed. The latest order detail has been loaded.`,
        });
      return true;
    } catch {
      if (active(entry, false))
        update(request.orderId, {
          ...entry,
          phase: 'committed-refresh-failed',
          message: `${actionLabel(request.action)} was confirmed, but the latest order detail could not be loaded. Refresh the order.`,
        });
      return false;
    }
  }
  async function execute(entry: OrderOperation) {
    const id = entry.attempt.request.orderId;
    if (busy.current.has(id) || !active(entry, true) || entry.restored) return;
    busy.current.add(id);
    update(id, {
      ...entry,
      phase: 'submitting',
      message: `Confirming ${actionLabel(entry.attempt.request.action).toLowerCase()}…`,
    });
    try {
      const request = entry.attempt.request;
      if (isResolution(request)) {
        const response = await resolveOrder(request);
        const expected =
          request.action === 'CANCEL_ORDER'
            ? null
            : (
                {
                  APPROVE_RETURN: 'APPROVED',
                  REJECT_RETURN: 'REJECTED',
                  CONFIRM_RETURN: 'RECEIVED',
                } as const
              )[request.action];
        if (
          response.result.orderId !== request.orderId ||
          response.result.revision !== request.expectedRevision + 1 ||
          response.result.status !==
            (request.action === 'CANCEL_ORDER' ? 'CANCELLED' : 'DELIVERED') ||
          response.result.returnState !== expected
        )
          throw new OrderFailure('invalid-response');
      } else {
        const shipment = orderTransitionRequestSchema.parse(request);
        const response = await transitionOrder(shipment);
        if (
          response.result.orderId !== request.orderId ||
          response.result.revision !== request.expectedRevision + 1 ||
          response.result.status !== orderActionStatus[shipment.action]
        )
          throw new OrderFailure('invalid-response');
      }
      if (!active(entry, true)) return;
      const committed = {
        ...entry,
        phase: 'committed' as const,
        message: `${actionLabel(entry.attempt.request.action)} was confirmed. Loading the latest order details…`,
      };
      update(id, committed);
      await refresh(committed);
    } catch (error) {
      if (!active(entry, true)) return;
      const kind = error instanceof OrderFailure ? error.kind : 'uncertain';
      if (kind === 'denied' || kind === 'expired') {
        update(id, {
          ...entry,
          phase: 'authorization-unavailable',
          message: 'Order access is unavailable.',
        });
        failClosed(kind);
      } else if (
        [
          'conflict',
          'restricted',
          'not-found',
          'validation',
          'identity',
        ].includes(kind)
      ) {
        if (
          entry.phase === 'unconfirmed' ||
          entry.phase === 'authorization-unavailable'
        ) {
          update(id, {
            ...entry,
            phase: 'unconfirmed',
            message:
              'A later request was rejected, but the earlier outcome remains unconfirmed. Check trusted operation status.',
          });
          return;
        }
        const storage = browserStorage();
        setJournalIssue(
          !storage ||
            !removeOrderJournal(storage, entry.attempt.request.operationId) ||
            readOrderJournal(storage).issue,
        );
        update(id, {
          ...entry,
          phase: 'rejected',
          message:
            'The order changed or is no longer eligible. Refresh and review it before another action.',
        });
        void client.invalidateQueries({ queryKey: ['adminOrders'] });
      } else {
        update(id, {
          ...entry,
          phase: 'unconfirmed',
          message:
            'The order transition outcome is unconfirmed. Check trusted status before another action.',
        });
      }
    } finally {
      busy.current.delete(id);
    }
  }
  const start: OrderOperationValue['start'] = async (
    orderId,
    expectedRevision,
    action = 'MARK_PACKED',
    details,
  ) => {
    const now = current.current.session;
    const retained = Object.fromEntries(
      Object.entries(entriesRef.current).filter(
        ([, value]) => value.phase !== 'committed' || !value.refreshed,
      ),
    );
    if (
      Object.keys(retained).length !== Object.keys(entriesRef.current).length
    ) {
      entriesRef.current = retained;
      setEntries(retained);
    }
    if (
      !now ||
      busy.current.has(orderId) ||
      entriesRef.current[orderId] ||
      Object.keys(entriesRef.current).length >= ORDER_JOURNAL_LIMIT ||
      journalIssue
    ) {
      if (Object.keys(entriesRef.current).length >= ORDER_JOURNAL_LIMIT)
        setJournalIssue(true);
      return;
    }
    const base = {
      orderId,
      action,
      expectedRevision,
      operationId: crypto.randomUUID(),
    };
    const request = ['CANCEL_ORDER', 'REJECT_RETURN'].includes(action)
      ? { ...base, reasonCode: details?.reasonCode }
      : action === 'CONFIRM_RETURN'
        ? { ...base, disposition: details?.disposition }
        : base;
    const parsed = [
      'CANCEL_ORDER',
      'APPROVE_RETURN',
      'REJECT_RETURN',
      'CONFIRM_RETURN',
    ].includes(action)
      ? orderResolutionRequestSchema.safeParse(request)
      : null;
    if (parsed && !parsed.success) return;
    const attempt = beginOrderAttempt(
      (parsed?.success ? parsed.data : request) as Parameters<
        typeof beginOrderAttempt
      >[0],
    );
    const entry: OrderOperation = {
      actorUid: now.uid,
      grantVersion: now.grantVersion,
      scopes: scopesKey(now.scopes),
      attempt,
      restored: false,
      refreshed: false,
      phase: 'submitting',
      message: '',
    };
    const submit = async () => {
      if (!active(entry, true) || entriesRef.current[orderId]) return;
      const storage = browserStorage();
      if (
        !storage ||
        !createOrderJournal(
          storage,
          journalForAttempt(now.uid, now.grantVersion, attempt.request),
        )
      ) {
        setJournalIssue(true);
        return;
      }
      await execute(entry);
    };
    if (navigator.locks?.request) {
      await navigator.locks.request(
        `trennex:order:${now.uid}:${orderId}`,
        submit,
      );
    } else {
      await submit();
    }
  };
  const reconcile: OrderOperationValue['reconcile'] = async (orderId) => {
    const entry = entriesRef.current[orderId];
    if (
      !entry ||
      !['unconfirmed', 'authorization-unavailable'].includes(entry.phase) ||
      !active(entry, false) ||
      busy.current.has(orderId)
    )
      return;
    busy.current.add(orderId);
    update(orderId, {
      ...entry,
      phase: 'reconciling',
      message: 'Checking trusted operation status…',
    });
    try {
      const response = isResolution(entry.attempt.request)
        ? await reconcileOrderResolution(entry.attempt.request.operationId)
        : await reconcileOrderOperation(entry.attempt.request.operationId);
      if (!active(entry, false)) return;
      const result = applyOrderRecovery(entry.attempt, response);
      if (result.state === 'COMMITTED') {
        const committed = {
          ...entry,
          phase: 'committed' as const,
          message: `${actionLabel(entry.attempt.request.action)} was confirmed. Loading the latest order details…`,
        };
        update(orderId, committed);
        await refresh(committed);
      } else
        update(orderId, {
          ...entry,
          phase: 'unconfirmed',
          message: entry.restored
            ? 'The outcome is still unconfirmed. Check trusted operation status again later; this restored attempt cannot be retried.'
            : 'The outcome is still unconfirmed. You may check again or retry the exact request when eligible.',
        });
    } catch (error) {
      if (!active(entry, false)) return;
      const kind = error instanceof OrderFailure ? error.kind : 'uncertain';
      if (kind === 'denied' || kind === 'expired') failClosed(kind);
      update(orderId, {
        ...entry,
        phase:
          kind === 'denied' || kind === 'expired'
            ? 'authorization-unavailable'
            : 'unconfirmed',
        message:
          'Trusted operation status is unavailable. The outcome remains unconfirmed.',
      });
    } finally {
      busy.current.delete(orderId);
    }
  };
  const retry: OrderOperationValue['retry'] = async (orderId) => {
    const entry = entriesRef.current[orderId];
    if (
      entry?.phase !== 'unconfirmed' ||
      entry.restored ||
      !active(entry, true)
    )
      return;
    const storage = browserStorage();
    if (
      !storage ||
      !hasExactOrderJournal(
        storage,
        journalForAttempt(
          entry.actorUid,
          entry.grantVersion,
          entry.attempt.request,
        ),
      )
    ) {
      setJournalIssue(true);
      return;
    }
    await execute(entry);
  };
  const dismiss: OrderOperationValue['dismiss'] = (orderId) => {
    const entry = entriesRef.current[orderId];
    if (
      entry?.phase === 'committed' ||
      entry?.phase === 'committed-refresh-failed' ||
      entry?.phase === 'rejected'
    ) {
      if (entry.phase === 'committed-refresh-failed') {
        const storage = browserStorage();
        setJournalIssue(
          !storage ||
            !removeOrderJournal(storage, entry.attempt.request.operationId) ||
            readOrderJournal(storage).issue,
        );
      }
      update(orderId, null);
    }
  };
  return (
    <OrderOperationContext.Provider
      value={{ entries, journalIssue, start, reconcile, retry, dismiss }}
    >
      {children}
    </OrderOperationContext.Provider>
  );
}
