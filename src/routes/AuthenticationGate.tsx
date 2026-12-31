import { Navigate, Route, Routes } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AppProviders } from '@/app/providers/AppProviders';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { DashboardFiltersProvider } from '@/features/dashboard';
import { CatalogViewProvider } from '@/features/catalog-view';
import { OrderOperationProvider } from '@/features/orders';
import { ForgotPasswordPage, LoginPage, useAuth } from '@/features/auth';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AuthorizationGate } from './AuthorizationGate';

function CatalogWithQueryCache({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  return (
    <CatalogViewProvider
      onConfirmed={() => {
        client.removeQueries({ queryKey: ['adminCatalog'] });
        client.removeQueries({ queryKey: ['adminDashboard'] });
      }}
    >
      {children}
    </CatalogViewProvider>
  );
}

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
        <DashboardQueryProvider>
          <OrderOperationProvider>
            <CatalogWithQueryCache>
              <AuthorizationGate />
            </CatalogWithQueryCache>
          </OrderOperationProvider>
        </DashboardQueryProvider>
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
