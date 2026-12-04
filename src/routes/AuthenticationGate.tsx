import { Navigate, Route, Routes } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { DashboardFiltersProvider } from '@/features/dashboard';
import { CatalogViewProvider } from '@/features/catalog-view';
import { ForgotPasswordPage, LoginPage, useAuth } from '@/features/auth';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AuthorizationGate } from './AuthorizationGate';

export function StagingAuthRoutes() {
  const { session } = useAuth();
  if (session.status === 'initializing')
    return (
      <AuthLayout>
        <h2>Checking your session…</h2>
        <p role="status">Please wait while the secure session initializes.</p>
      </AuthLayout>
    );
  if (session.status === 'failure')
    return (
      <AuthLayout>
        <h2>Authentication unavailable.</h2>
        <p role="alert">
          The secure session could not be initialized. Please reload or try
          again later.
        </p>
        <button
          className="button button-secondary"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
      </AuthLayout>
    );
  if (session.status === 'authorization-pending')
    return (
      <DashboardFiltersProvider>
        <CatalogViewProvider>
          <DashboardQueryProvider>
            <AuthorizationGate />
          </DashboardQueryProvider>
        </CatalogViewProvider>
      </DashboardFiltersProvider>
    );
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function AuthenticationGate() {
  return (
    <AppProviders>
      <StagingAuthRoutes />
    </AppProviders>
  );
}
