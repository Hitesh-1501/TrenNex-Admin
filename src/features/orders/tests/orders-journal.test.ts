import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ORDER_JOURNAL_PREFIX,
  createOrderJournal,
  hasExactOrderJournal,
  journalForAttempt,
  journalKey,
  readOrderJournal,
  removeOrderJournal,
} from '../utils/order-recovery-journal';

function entry(index: number, actorUid = 'admin-a') {
  return journalForAttempt(actorUid, 1, {
    orderId: `ord_${index}`,
    action: 'MARK_PACKED',
    expectedRevision: 0,
    operationId: `operation_${String(index).padStart(4, '0')}`,
  });
}

beforeEach(() => window.localStorage.clear());

describe('order recovery journal', () => {
  it('stores only bounded operation identity and reads it back before submission', () => {
    const value = entry(1);
    expect(createOrderJournal(window.localStorage, value)).toBe(true);
    expect(readOrderJournal(window.localStorage)).toEqual({
      entries: [value],
      issue: false,
    });
    expect(hasExactOrderJournal(window.localStorage, value)).toBe(true);
    const raw =
      window.localStorage.getItem(journalKey(value.operationId)) ?? '';
    expect(Object.keys(JSON.parse(raw))).toEqual([
      'schemaVersion',
      'projectId',
      'actorUid',
      'grantVersion',
      'orderId',
      'action',
      'expectedRevision',
      'operationId',
    ]);
    expect(raw).not.toMatch(/customer|address|price|token|credential|item/i);
  });

  it('rejects a duplicate order and a full journal without evicting unresolved entries', () => {
    expect(createOrderJournal(window.localStorage, entry(1))).toBe(true);
    expect(
      createOrderJournal(window.localStorage, {
        ...entry(1),
        operationId: 'operation_another',
      }),
    ).toBe(false);
    for (let index = 2; index <= 20; index += 1)
      expect(createOrderJournal(window.localStorage, entry(index))).toBe(true);
    expect(createOrderJournal(window.localStorage, entry(21))).toBe(false);
    expect(readOrderJournal(window.localStorage).entries).toHaveLength(20);
  });

  it('fails closed on malformed, unsupported, tampered and duplicate journal rows', () => {
    const value = entry(1);
    window.localStorage.setItem(journalKey(value.operationId), '{bad-json');
    expect(readOrderJournal(window.localStorage).issue).toBe(true);
    window.localStorage.setItem(
      journalKey(value.operationId),
      JSON.stringify({ ...value, schemaVersion: 2 }),
    );
    expect(readOrderJournal(window.localStorage).issue).toBe(true);
    window.localStorage.setItem(
      journalKey(value.operationId),
      JSON.stringify({ ...value, orderId: 'ord_other' }),
    );
    expect(hasExactOrderJournal(window.localStorage, value)).toBe(false);
    window.localStorage.setItem(
      journalKey(value.operationId),
      JSON.stringify(value),
    );
    window.localStorage.setItem(
      `${ORDER_JOURNAL_PREFIX}wrong`,
      JSON.stringify(value),
    );
    expect(readOrderJournal(window.localStorage).issue).toBe(true);
  });

  it('prevents mutation when storage writes fail and removes only the chosen terminal record', () => {
    const original = entry(1);
    const other = entry(2, 'admin-b');
    expect(createOrderJournal(window.localStorage, other)).toBe(true);
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota');
      });
    expect(createOrderJournal(window.localStorage, original)).toBe(false);
    spy.mockRestore();
    const readFailure = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('storage unavailable');
      });
    expect(createOrderJournal(window.localStorage, original)).toBe(false);
    readFailure.mockRestore();
    expect(
      window.localStorage.getItem(journalKey(original.operationId)),
    ).toBeNull();
    expect(createOrderJournal(window.localStorage, original)).toBe(true);
    expect(removeOrderJournal(window.localStorage, original.operationId)).toBe(
      true,
    );
    expect(readOrderJournal(window.localStorage).entries).toEqual([other]);
  });
});
