import { z } from 'zod';

const KEY = 'trennex.marketing.banner.recovery.v1';
const marker = z.strictObject({
  owner: z.string().min(1).max(300),
  operationId: z.uuid(),
  action: z.enum(['SAVE', 'PUBLISH', 'SET_ACTIVE', 'ARCHIVE']),
  collision: z.boolean().optional(),
});
export type BannerMarker = z.infer<typeof marker>;
export type RecoveryState = BannerMarker | 'corrupt' | 'foreign' | null;

export function readRecovery(owner: string): RecoveryState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = marker.safeParse(JSON.parse(raw));
    if (!parsed.success) return 'corrupt';
    return parsed.data.owner === owner ? parsed.data : 'foreign';
  } catch {
    return 'corrupt';
  }
}
export function rememberRecovery(
  owner: string,
  operationId: string,
  action: BannerMarker['action'],
) {
  if (readRecovery(owner))
    throw new Error('Resolve the previous banner operation first.');
  sessionStorage.setItem(
    KEY,
    JSON.stringify(marker.parse({ owner, operationId, action })),
  );
}
export function clearRecovery(owner: string, operationId: string) {
  const current = readRecovery(owner);
  if (
    current &&
    current !== 'corrupt' &&
    current !== 'foreign' &&
    current.operationId === operationId
  )
    sessionStorage.removeItem(KEY);
}
export function markCollision(owner: string, operationId: string) {
  const current = readRecovery(owner);
  if (
    !current ||
    current === 'corrupt' ||
    current === 'foreign' ||
    current.operationId !== operationId
  )
    throw new Error('Operation evidence changed.');
  sessionStorage.setItem(
    KEY,
    JSON.stringify(marker.parse({ ...current, collision: true })),
  );
}
