/** Shared wire-level scope contract; the backend allowlist is authoritative. */
export const ADMIN_PERMISSIONS = [
  'catalog',
  'inventory',
  'orders',
  'reviews',
  'promotions',
  'media',
  'audit',
] as const;
export type Permission = (typeof ADMIN_PERMISSIONS)[number];
