import { callCatalog } from '@/lib/catalog/catalog';
import {
  inventoryDetailSchema,
  inventoryListSchema,
  inventoryMutationSchema,
  inventoryOperationSchema,
  movementListSchema,
} from '../schemas/inventory.schema';

export type InventoryFilters = {
  productId?: string;
  productPrefix?: string;
  skuPrefix?: string;
  active?: boolean;
  stockState?: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  limit?: number;
  cursor?: string;
};
export type StockAdjustment = {
  variantId: string;
  expectedRevision: number;
  operationId: string;
  mode: 'DELTA' | 'SET';
  deltaOnHand?: number;
  targetOnHand?: number;
  reasonCode:
    'RECEIPT' | 'DAMAGE' | 'RETURN' | 'COUNT_CORRECTION' | 'TRANSFER' | 'OTHER';
  note?: string;
};
export const listInventory = (
  request: InventoryFilters,
  signal?: AbortSignal,
) => callCatalog('listAdminInventory', request, inventoryListSchema, signal);
export const getInventory = (variantId: string, signal?: AbortSignal) =>
  callCatalog(
    'getAdminInventory',
    { variantId },
    inventoryDetailSchema,
    signal,
  );
export const listMovements = (
  variantId: string,
  cursor?: string,
  signal?: AbortSignal,
) =>
  callCatalog(
    'listAdminStockMovements',
    {
      variantId,
      limit: 25,
      ...(cursor ? { cursor } : {}),
    },
    movementListSchema,
    signal,
  );
export const adjustStock = (request: StockAdjustment) =>
  callCatalog('adjustAdminStock', request, inventoryMutationSchema);
export const reconcileStockOperation = (operationId: string) =>
  callCatalog(
    'reconcileAdminInventoryOperation',
    { operationId },
    inventoryOperationSchema,
  );
