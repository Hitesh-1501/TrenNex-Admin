import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from '@/features/auth';
import {
  AccessDeniedPage,
  AuthorizationError,
  AuthorizationLoading,
  ProtectedPlaceholderPage,
  useAuthorization,
} from '@/features/authorization';
import StagingOverviewPage from '@/features/overview/StagingOverviewPage';
import { permittedNavigation, previewRoutes } from '@/config/navigation';
import AdminLayout from '@/layouts/AdminLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { PermissionGate } from './PermissionGate';

export function AuthorizationGate() {
  const { state } = useAuthorization();
  const { session: identity, signOut } = useAuth();
  if (state.status === 'signed-out' || state.status === 'verifying')
    return <AuthorizationLoading />;
  if (state.status === 'denied')
    return (
      <AuthLayout>
        <AccessDeniedPage />
      </AuthLayout>
    );
  if (state.status === 'unavailable' || state.status === 'expired')
    return <AuthorizationError expired={state.status === 'expired'} />;
  if (state.status !== 'authorized') return <AuthorizationLoading />;

  const groups = permittedNavigation(state.session.scopes);
  const sessionKey = `${state.session.uid}:${state.session.grantVersion}:${state.session.scopes.join(',')}`;
  return (
    <Routes>
      <Route
        element={
          <AdminLayout
            key={sessionKey}
            groups={groups}
            staging
            identityLabel={identity.user?.email ?? state.session.uid}
            onSignOut={() => {
              void signOut();
            }}
          />
        }
      >
        <Route index element={<StagingOverviewPage />} />
        {previewRoutes
          .filter((item) => item.permission)
          .map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={
                <PermissionGate permission={item.permission!}>
                  <ProtectedPlaceholderPage
                    title={item.label}
                    milestone={item.milestone}
                  />
                </PermissionGate>
              }
            />
          ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
