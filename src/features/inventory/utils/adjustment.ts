import type { InventoryRow } from '../schemas/inventory.schema';
import type { StockAdjustment } from '../services/inventory.service';

export type AdjustmentMode = 'ADD' | 'REMOVE' | 'SET';
export type AdjustmentFields = {
  mode: AdjustmentMode;
  quantity: string;
  reasonCode: StockAdjustment['reasonCode'];
  note: string;
};
export function proposedAdjustment(
  record: InventoryRow,
  fields: AdjustmentFields,
):
  | {
      onHand: number;
      available: number;
      request: Omit<StockAdjustment, 'operationId'>;
    }
  | { error: string } {
  const { mode, quantity, reasonCode } = fields;
  if (!/^\d+$/.test(quantity.trim()))
    return { error: 'Enter a whole, nonnegative quantity.' };
  const amount = Number(quantity.trim());
  if (!Number.isSafeInteger(amount))
    return { error: 'Quantity exceeds the supported range.' };
  if (mode !== 'SET' && amount === 0)
    return { error: 'Enter a quantity greater than zero.' };
  if ((!record.active || record.productStatus === 'ARCHIVED') && mode !== 'SET')
    return {
      error: 'Inactive variants and archived products accept corrections only.',
    };
  if (
    mode === 'ADD' &&
    !['RECEIPT', 'RETURN', 'TRANSFER', 'OTHER'].includes(reasonCode)
  )
    return { error: 'Choose a reason for adding stock.' };
  if (
    mode === 'REMOVE' &&
    !['DAMAGE', 'TRANSFER', 'OTHER'].includes(reasonCode)
  )
    return { error: 'Choose a reason for removing stock.' };
  if (mode === 'SET' && !['COUNT_CORRECTION', 'OTHER'].includes(reasonCode))
    return { error: 'Choose a correction reason.' };
  if (
    fields.note.length > 200 ||
    [...fields.note].some(
      (character) => character.charCodeAt(0) < 32 || character === '\\',
    )
  )
    return {
      error:
        'Notes must be at most 200 characters with no line breaks or backslashes.',
    };
  const onHand =
    mode === 'ADD'
      ? record.onHand + amount
      : mode === 'REMOVE'
        ? record.onHand - amount
        : amount;
  if (!Number.isSafeInteger(onHand) || onHand < 0)
    return { error: 'Resulting stock is outside the supported range.' };
  if (onHand < record.reserved)
    return { error: 'On-hand stock cannot fall below reserved stock.' };
  if (onHand === record.onHand)
    return { error: 'The adjustment would not change stock.' };
  const request: Omit<StockAdjustment, 'operationId'> = {
    variantId: record.variantId,
    expectedRevision: record.revision,
    mode: mode === 'SET' ? 'SET' : 'DELTA',
    reasonCode,
    note: fields.note.trim(),
    ...(mode === 'SET'
      ? { targetOnHand: onHand }
      : {
          deltaOnHand: mode === 'ADD' ? amount : -amount,
        }),
  };
  return { onHand, available: onHand - record.reserved, request };
}

export function normalizedProductPrefix(value: string) {
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9 -]{0,79}$/.test(normalized) ? normalized : '';
}
export function normalizedSkuPrefix(value: string) {
  const normalized = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(normalized) ? normalized : '';
}
