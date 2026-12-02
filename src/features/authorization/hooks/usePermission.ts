import type { Permission } from '../utils/permissions';
import { hasPermission } from '../utils/permissions';
import { useAuthorization } from './useAuthorization';

export function usePermission(permission: Permission): boolean {
  const { state } = useAuthorization();
  return (
    state.status === 'authorized' &&
    hasPermission(state.session.scopes, permission)
  );
}
