import { CatalogFailure } from '@/lib/catalog/catalog';

export function inventoryMessage(error: unknown) {
  const kind = error instanceof CatalogFailure ? error.kind : 'uncertain';
  return {
    expired: 'Your session expired. Sign in again.',
    denied: 'Inventory administrator access is no longer available.',
    duplicate:
      'This operation ID belongs to a different action. Keep it for review.',
    'not-found': 'This inventory record is no longer available.',
    conflict:
      'Inventory changed. Refresh and review the current quantities before retrying.',
    restricted:
      'The stock change violates an inventory prerequisite. Refresh and review the quantities.',
    validation: 'Review the adjustment fields and try again.',
    'invalid-response':
      'The trusted response was unexpected. The stock change remains unconfirmed.',
    'recovery-expired':
      'A recovery deadline passed. Check trusted operation status before another change.',
    offline: 'You are offline. Reconnect and reconcile the same operation.',
    uncertain:
      'The stock change could not be confirmed. Keep the operation ID and check its trusted status.',
  }[kind];
}
