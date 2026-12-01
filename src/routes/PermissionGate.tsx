import type { ReactNode } from 'react';
import {
  AccessDeniedPage,
  usePermission,
  type Permission,
} from '@/features/authorization';

export function PermissionGate({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  return usePermission(permission) ? (
    children
  ) : (
    <AccessDeniedPage routeDenied />
  );
}
