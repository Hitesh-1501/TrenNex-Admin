import { z } from 'zod';

const KEY = 'trennex.inventory.recovery.v1';
const marker = z.strictObject({
  owner: z.string().min(1).max(300),
  operationId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  variantId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
});
export type InventoryMarker = z.infer<typeof marker>;
function all(): InventoryMarker[] {
  try {
    const result = z
      .array(marker)
      .max(20)
      .safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? '[]'));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}
export function recoveryFor(owner: string) {
  return all().find((item) => item.owner === owner) ?? null;
}
export function rememberInventoryOperation(value: InventoryMarker) {
  const existing = recoveryFor(value.owner);
  if (
    existing &&
    (existing.operationId !== value.operationId ||
      existing.variantId !== value.variantId)
  )
    throw new Error(
      'Resolve the prior inventory operation before a new adjustment.',
    );
  const next = [...all().filter((item) => item.owner !== value.owner), value];
  sessionStorage.setItem(KEY, JSON.stringify(next));
}
export function forgetInventoryOperation(owner: string, operationId: string) {
  sessionStorage.setItem(
    KEY,
    JSON.stringify(
      all().filter(
        (item) => item.owner !== owner || item.operationId !== operationId,
      ),
    ),
  );
}
