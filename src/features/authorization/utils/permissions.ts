import { ADMIN_PERMISSIONS, type Permission } from '@/types/permission';

export const PERMISSIONS = ADMIN_PERMISSIONS;
export type { Permission };

export function hasPermission(
  scopes: readonly Permission[],
  required: Permission,
): boolean {
  return scopes.includes(required);
}
