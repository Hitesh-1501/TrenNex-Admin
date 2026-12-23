import { z } from 'zod';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { orderTransitionRequestSchema } from '../schemas/orders.schema';

export const ORDER_JOURNAL_PREFIX = 'trennex:order-recovery:v1:';
export const ORDER_JOURNAL_LIMIT = 20;
const MAX_STORAGE_KEYS = 1000;

const journalSchema = z.strictObject({
  schemaVersion: z.literal(1),
  projectId: z.literal(STAGING_PROJECT_ID),
  actorUid: z.string().min(1).max(128),
  grantVersion: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  orderId: orderTransitionRequestSchema.shape.orderId,
  action: orderTransitionRequestSchema.shape.action,
  expectedRevision: orderTransitionRequestSchema.shape.expectedRevision,
  operationId: orderTransitionRequestSchema.shape.operationId,
});

/** Only operation identity, never customer/order snapshots or credentials. */
export type OrderJournalEntry = z.infer<typeof journalSchema>;
export type JournalRead = { entries: OrderJournalEntry[]; issue: boolean };

export function journalKey(operationId: string) {
  return `${ORDER_JOURNAL_PREFIX}${operationId}`;
}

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
      if (!parsed.success || key !== journalKey(parsed.data.operationId))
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
  const key = journalKey(parsed.operationId);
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
    const raw = storage.getItem(journalKey(value.operationId));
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
  request: {
    orderId: string;
    action: z.infer<typeof orderTransitionRequestSchema.shape.action>;
    expectedRevision: number;
    operationId: string;
  },
): OrderJournalEntry {
  return journalSchema.parse({
    schemaVersion: 1,
    projectId: STAGING_PROJECT_ID,
    actorUid,
    grantVersion,
    ...request,
  });
}
