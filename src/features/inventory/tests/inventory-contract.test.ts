import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  inventoryListSchema,
  inventoryOperationSchema,
  movementListSchema,
  type InventoryRow,
} from '../schemas/inventory.schema';
import {
  proposedAdjustment,
  normalizedProductPrefix,
  normalizedSkuPrefix,
} from '../utils/adjustment';
import {
  forgetInventoryOperation,
  recoveryFor,
  rememberInventoryOperation,
} from '../utils/recovery';

export const row: InventoryRow = {
  productId: 'prd_test',
  variantId: 'var_test',
  productName: 'Copper Lamp',
  productStatus: 'ACTIVE',
  sku: 'LAMP-001',
  variantName: 'Standard',
  active: true,
  onHand: 12,
  reserved: 2,
  available: 10,
  lowStockThreshold: 5,
  stockState: 'IN_STOCK',
  revision: 3,
  updatedAt: null,
};
const movement = {
  id: 'mov_test',
  productId: row.productId,
  variantId: row.variantId,
  kind: 'CHECKOUT',
  deltaOnHand: -2,
  beforeOnHand: 12,
  afterOnHand: 10,
  beforeAvailable: 10,
  afterAvailable: 8,
  beforeRevision: 3,
  afterRevision: 4,
  reasonCode: 'CHECKOUT',
  note: '',
  actorUid: null,
  checkoutOrderId: 'ord_test',
  createdAt: '2026-12-07T00:00:00.000Z',
};
beforeEach(() => sessionStorage.clear());
describe('inventory callable contracts and adjustment rules', () => {
  it('accepts only allowlisted inventory, movement and reconciliation responses', () => {
    expect(
      inventoryListSchema.parse({
        schemaVersion: 1,
        result: {
          items: [row],
          nextCursor: 'cursor',
        },
      }).result.items[0].reserved,
    ).toBe(2);
    expect(
      inventoryListSchema.safeParse({
        schemaVersion: 1,
        result: {
          items: [{ ...row, customerEmail: 'private@example.test' }],
        },
      }).success,
    ).toBe(false);
    expect(
      inventoryListSchema.safeParse({
        schemaVersion: 1,
        result: {
          items: [{ ...row, available: 11 }],
        },
      }).success,
    ).toBe(false);
    expect(
      movementListSchema.parse({
        schemaVersion: 1,
        result: {
          items: [movement],
        },
      }).result.items[0].kind,
    ).toBe('CHECKOUT');
    expect(
      movementListSchema.safeParse({
        schemaVersion: 1,
        result: {
          items: [{ ...movement, customerUid: 'secret' }],
        },
      }).success,
    ).toBe(false);
    expect(
      inventoryOperationSchema.parse({
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          response: { inventory: row },
        },
      }).result.state,
    ).toBe('COMMITTED');
  });
  it('previews adds, removals and SET corrections without changing reservations', () => {
    for (const [mode, quantity, reasonCode, expected] of [
      ['ADD', '4', 'RECEIPT', 16],
      ['REMOVE', '3', 'DAMAGE', 9],
      ['SET', '8', 'COUNT_CORRECTION', 8],
    ] as const) {
      const result = proposedAdjustment(row, {
        mode,
        quantity,
        reasonCode,
        note: 'Counted',
      });
      expect('error' in result).toBe(false);
      if (!('error' in result)) {
        expect(result.onHand).toBe(expected);
        expect(result.available).toBe(expected - row.reserved);
        expect(result.request.expectedRevision).toBe(3);
        expect(result.request).not.toHaveProperty('reserved');
      }
    }
  });
  it('blocks overflow, no-ops, reserved violations and inactive DELTA', () => {
    const fields = {
      mode: 'REMOVE' as const,
      quantity: '11',
      reasonCode: 'DAMAGE' as const,
      note: '',
    };
    expect(proposedAdjustment(row, fields)).toHaveProperty('error');
    expect(
      proposedAdjustment(row, { ...fields, quantity: '0' }),
    ).toHaveProperty('error');
    expect(
      proposedAdjustment(row, {
        mode: 'SET',
        quantity: '12',
        reasonCode: 'COUNT_CORRECTION',
        note: '',
      }),
    ).toHaveProperty('error');
    expect(
      proposedAdjustment(row, {
        ...fields,
        quantity: String(Number.MAX_SAFE_INTEGER + 1),
      }),
    ).toHaveProperty('error');
    expect(
      proposedAdjustment(
        { ...row, active: false },
        { ...fields, quantity: '1' },
      ),
    ).toHaveProperty('error');
    expect(
      proposedAdjustment(
        { ...row, productStatus: 'ARCHIVED' },
        { ...fields, quantity: '1' },
      ),
    ).toHaveProperty('error');
    expect(
      proposedAdjustment(
        { ...row, active: false },
        {
          mode: 'SET',
          quantity: '9',
          reasonCode: 'COUNT_CORRECTION',
          note: '',
        },
      ),
    ).toHaveProperty('onHand', 9);
    expect(
      proposedAdjustment(row, {
        mode: 'ADD',
        quantity: '1',
        reasonCode: 'DAMAGE',
        note: '',
      }),
    ).toHaveProperty('error');
  });
  it('normalizes supported search prefixes without sending invalid filters', () => {
    expect(normalizedProductPrefix('  Copper Lamp ')).toBe('copper lamp');
    expect(normalizedSkuPrefix(' lamp-001 ')).toBe('LAMP-001');
    expect(normalizedSkuPrefix('bad*')).toBe('');
  });
  it('keeps a grant-scoped operation ID until trusted settlement', () => {
    const value = {
      owner: 'admin:1:inventory',
      operationId: 'operation-123',
      variantId: row.variantId,
    };
    rememberInventoryOperation(value);
    expect(recoveryFor(value.owner)).toEqual(value);
    expect(recoveryFor('other:1:inventory')).toBeNull();
    expect(() =>
      rememberInventoryOperation({ ...value, operationId: 'another-123' }),
    ).toThrow();
    forgetInventoryOperation(value.owner, 'different-123');
    expect(recoveryFor(value.owner)).toEqual(value);
    forgetInventoryOperation(value.owner, value.operationId);
    expect(recoveryFor(value.owner)).toBeNull();
    vi.restoreAllMocks();
  });
});
