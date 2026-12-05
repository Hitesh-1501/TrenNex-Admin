import { z } from 'zod';
import {
  catalogOperationStatusSchema,
  callCatalog,
} from '@/lib/catalog/catalog';
import type { CatalogAttemptSlot } from './CatalogViewContext';

const KEY = 'trennex.catalog.recovery.v1';
const markerSchema = z.strictObject({
  owner: z.string().min(1).max(300),
  slot: z.enum([
    'categorySave',
    'brandSave',
    'categoryActive',
    'brandActive',
    'productSave',
    'variantSave',
    'variantActive',
    'productPublish',
    'productArchive',
  ]),
  operationId: z.string().regex(/^[A-Za-z0-9_-]{10,128}$/),
  expiresAt: z.number().int().positive(),
});
export type RecoveryMarker = z.infer<typeof markerSchema>;

function all(): RecoveryMarker[] {
  try {
    const parsed = z
      .array(markerSchema)
      .max(30)
      .safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? '[]'));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function write(markers: RecoveryMarker[]) {
  sessionStorage.setItem(KEY, JSON.stringify(markers));
}

export function recoveryFor(owner: string): RecoveryMarker[] {
  return all().filter((item) => item.owner === owner);
}

export function rememberAttempt(
  owner: string,
  slot: CatalogAttemptSlot,
  operationId: string,
) {
  const current = all().filter((item) => item.operationId !== operationId);
  write([
    ...current,
    {
      owner,
      slot,
      operationId,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    },
  ]);
}

export function forgetAttempt(operationId: string) {
  write(all().filter((item) => item.operationId !== operationId));
}

export const reconcileOperation = (operationId: string) =>
  callCatalog(
    'reconcileAdminCatalogOperation',
    { operationId },
    catalogOperationStatusSchema,
  );
