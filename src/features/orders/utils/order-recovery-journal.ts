import { z } from 'zod';
import { ACTIVE_PROJECT_ID, STAGING_PROJECT_ID } from '@/config/environment';
import {
  orderTransitionRequestSchema,
  orderResolutionRequestSchema,
} from '../schemas/orders.schema';
import type { OrderRequest } from './order-attempt';

// Retain the existing C6 key for unresolved C6 operations. Fresh C7 uses a
// distinct namespace, so opening it cannot read or erase a C6 attempt.
export const ORDER_JOURNAL_PREFIX =
  ACTIVE_PROJECT_ID === STAGING_PROJECT_ID
    ? 'trennex:order-recovery:v1:'
    : `trennex:order-recovery:v1:${ACTIVE_PROJECT_ID}:`;
export const ORDER_JOURNAL_LIMIT = 20;
const MAX_STORAGE_KEYS = 1000;

const shipmentJournalSchema = z.strictObject({
  schemaVersion: z.literal(1),
  projectId: z.literal(ACTIVE_PROJECT_ID),
  actorUid: z.string().min(1).max(128),
  grantVersion: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  orderId: orderTransitionRequestSchema.shape.orderId,
  action: orderTransitionRequestSchema.shape.action,
  expectedRevision: orderTransitionRequestSchema.shape.expectedRevision,
  operationId: orderTransitionRequestSchema.shape.operationId,
});
const resolutionJournalSchema = z
  .strictObject({
    schemaVersion: z.literal(2),
    projectId: z.literal(ACTIVE_PROJECT_ID),
    actorUid: z.string().min(1).max(128),
    grantVersion: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    orderId: orderTransitionRequestSchema.shape.orderId,
    action: z.enum([
      'CANCEL_ORDER',
      'APPROVE_RETURN',
      'REJECT_RETURN',
      'CONFIRM_RETURN',
    ]),
    expectedRevision: orderTransitionRequestSchema.shape.expectedRevision,
    operationId: orderTransitionRequestSchema.shape.operationId,
    reasonCode: z.string().max(40).optional(),
    disposition: z.enum(['RESTOCKABLE', 'NON_RESTOCKABLE']).optional(),
  })
  .refine(
    (value) =>
      orderResolutionRequestSchema.safeParse({
        orderId: value.orderId,
        action: value.action,
        expectedRevision: value.expectedRevision,
        operationId: value.operationId,
        ...(value.reasonCode ? { reasonCode: value.reasonCode } : {}),
        ...(value.disposition ? { disposition: value.disposition } : {}),
      }).success,
  );
const journalSchema = z.union([shipmentJournalSchema, resolutionJournalSchema]);

/** Only operation identity, never customer/order snapshots or credentials. */
export type OrderJournalEntry = z.infer<typeof journalSchema>;
export type JournalRead = { entries: OrderJournalEntry[]; issue: boolean };

export function journalKey(operationId: string) {
  return `${ORDER_JOURNAL_PREFIX}${operationId}`;
}
const entryOperationId = (entry: OrderJournalEntry) => entry.operationId;

/** Browser storage is untrusted. Any malformed namespaced row blocks new writes. */
export function readOrderJournal(storage: Storage): JournalRead {
  try {
    if (storage.length > MAX_STORAGE_KEYS) return { entries: [], issue: true };
    const entries: OrderJournalEntry[] = [];
    const seenOrders = new Set<string>();
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key?.startsWith(ORDER_JOURNAL_PREFIX)) continue;
      const raw = storage.getItem(key);
      if (raw === null || raw.length > 2048)
        return { entries: [], issue: true };
      const parsed = journalSchema.safeParse(JSON.parse(raw));
      if (!parsed.success || key !== journalKey(entryOperationId(parsed.data)))
        return { entries: [], issue: true };
      const orderKey = `${parsed.data.projectId}:${parsed.data.actorUid}:${parsed.data.orderId}`;
      if (seenOrders.has(orderKey)) return { entries: [], issue: true };
      seenOrders.add(orderKey);
      entries.push(parsed.data);
      if (entries.length > ORDER_JOURNAL_LIMIT)
        return { entries: [], issue: true };
    }
    return { entries, issue: false };
  } catch {
    return { entries: [], issue: true };
  }
}

/** A write and read-back must succeed before the callable can be invoked. */
export function createOrderJournal(storage: Storage, value: OrderJournalEntry) {
  const parsed = journalSchema.parse(value);
  const before = readOrderJournal(storage);
  if (before.issue || before.entries.length >= ORDER_JOURNAL_LIMIT)
    return false;
  if (
    before.entries.some(
      (entry) =>
        entry.actorUid === parsed.actorUid && entry.orderId === parsed.orderId,
    )
  )
    return false;
  const key = journalKey(entryOperationId(parsed));
  try {
    if (storage.getItem(key) !== null) return false;
    const serialized = JSON.stringify(parsed);
    storage.setItem(key, serialized);
    return storage.getItem(key) === serialized;
  } catch {
    return false;
  }
}

export function hasExactOrderJournal(
  storage: Storage,
  value: OrderJournalEntry,
) {
  try {
    const raw = storage.getItem(journalKey(entryOperationId(value)));
    if (raw === null) return false;
    const parsed = journalSchema.safeParse(JSON.parse(raw));
    return (
      parsed.success && JSON.stringify(parsed.data) === JSON.stringify(value)
    );
  } catch {
    return false;
  }
}

export function removeOrderJournal(storage: Storage, operationId: string) {
  try {
    storage.removeItem(journalKey(operationId));
    return storage.getItem(journalKey(operationId)) === null;
  } catch {
    return false;
  }
}

export function journalForAttempt(
  actorUid: string,
  grantVersion: number,
  request: OrderRequest,
): OrderJournalEntry {
  return journalSchema.parse(
    [
      'CANCEL_ORDER',
      'APPROVE_RETURN',
      'REJECT_RETURN',
      'CONFIRM_RETURN',
    ].includes(request.action)
      ? {
          schemaVersion: 2,
          projectId: ACTIVE_PROJECT_ID,
          actorUid,
          grantVersion,
          ...request,
        }
      : {
          schemaVersion: 1,
          projectId: ACTIVE_PROJECT_ID,
          actorUid,
          grantVersion,
          ...request,
        },
  );
}
export function requestFromJournal(entry: OrderJournalEntry): OrderRequest {
  return entry.schemaVersion === 1
    ? {
        orderId: entry.orderId,
        action: entry.action,
        expectedRevision: entry.expectedRevision,
        operationId: entry.operationId,
      }
    : orderResolutionRequestSchema.parse({
        orderId: entry.orderId,
        action: entry.action,
        expectedRevision: entry.expectedRevision,
        operationId: entry.operationId,
        ...(entry.reasonCode ? { reasonCode: entry.reasonCode } : {}),
        ...(entry.disposition ? { disposition: entry.disposition } : {}),
      });
}
