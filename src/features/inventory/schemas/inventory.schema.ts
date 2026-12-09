import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const quantity = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const timestamp = z.iso.datetime().nullable();
const envelope = <T extends z.ZodType>(result: T) =>
  z.strictObject({ schemaVersion: z.literal(1), result });

export const inventoryRowSchema = z
  .strictObject({
    productId: id,
    variantId: id,
    productName: z.string().min(1).max(120),
    productStatus: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
    sku: z.string().min(1).max(80),
    variantName: z.string().min(1).max(120),
    active: z.boolean(),
    onHand: quantity,
    reserved: quantity,
    available: quantity,
    lowStockThreshold: z.number().int().min(0).max(100),
    stockState: z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']),
    revision,
    updatedAt: timestamp,
  })
  .refine(
    (row) =>
      row.onHand >= row.reserved &&
      row.available === row.onHand - row.reserved &&
      row.stockState ===
        (row.available === 0
          ? 'OUT_OF_STOCK'
          : row.available <= row.lowStockThreshold
            ? 'LOW_STOCK'
            : 'IN_STOCK'),
  );

const page = <T extends z.ZodType>(item: T) =>
  envelope(
    z.strictObject({
      items: z.array(item).max(25),
      nextCursor: z.string().min(1).max(2048).optional(),
    }),
  );
export const inventoryListSchema = page(inventoryRowSchema);
export const inventoryDetailSchema = envelope(
  z.strictObject({ inventory: inventoryRowSchema }),
);
export const inventoryMutationSchema = inventoryDetailSchema;

export const movementSchema = z
  .strictObject({
    id,
    productId: id,
    variantId: id,
    kind: z.enum(['RECEIPT', 'REMOVAL', 'CORRECTION', 'CHECKOUT']),
    deltaOnHand: z
      .number()
      .int()
      .min(-Number.MAX_SAFE_INTEGER)
      .max(Number.MAX_SAFE_INTEGER),
    beforeOnHand: quantity,
    afterOnHand: quantity,
    beforeAvailable: quantity,
    afterAvailable: quantity,
    beforeRevision: revision,
    afterRevision: revision,
    reasonCode: z.string().min(1).max(40),
    note: z.string().max(200),
    actorUid: z.string().max(128).nullable(),
    checkoutOrderId: z.string().max(128).nullable(),
    createdAt: z.iso.datetime(),
  })
  .refine(
    (item) =>
      item.afterRevision === item.beforeRevision + 1 &&
      item.deltaOnHand === item.afterOnHand - item.beforeOnHand &&
      item.deltaOnHand === item.afterAvailable - item.beforeAvailable &&
      (item.kind === 'CHECKOUT'
        ? item.deltaOnHand < 0 &&
          item.actorUid === null &&
          Boolean(item.checkoutOrderId)
        : Boolean(item.actorUid) && item.checkoutOrderId === null),
  );
export const movementListSchema = page(movementSchema);
export const inventoryOperationSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('UNCONFIRMED') }),
    z.strictObject({
      state: z.literal('COMMITTED'),
      response: z.strictObject({
        inventory: inventoryRowSchema,
      }),
    }),
  ]),
);

export type InventoryRow = z.infer<typeof inventoryRowSchema>;
export type StockMovement = z.infer<typeof movementSchema>;
