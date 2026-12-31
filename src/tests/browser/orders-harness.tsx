import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthContext } from '@/features/auth/context/AuthContext';
import { AuthorizationContext } from '@/features/authorization/context/AuthorizationContext';
import { DashboardQueryProvider } from '@/app/providers/DashboardQueryProvider';
import { PermissionGate } from '@/routes/PermissionGate';
import {
  OrderListProvider,
  OrderOperationProvider,
  OrdersPage,
  OrderDetailPage,
} from '@/features/orders';
import AdminLayout from '@/layouts/AdminLayout';
import { permittedNavigation } from '@/config/navigation';
import '@/styles/index.css';

const uid = 'synthetic-admin';
const session = {
  schemaVersion: 1 as const,
  uid,
  role: 'admin' as const,
  scopes: ['orders' as const],
  grantVersion: 1,
  verifiedAt: Date.now(),
};
const auth = {
  session: {
    status: 'authorization-pending' as const,
    user: { uid, email: 'synthetic@example.test' },
  },
  signIn: async () => {},
  sendReset: async () => {},
  signOut: async () => {},
};
const authorization = {
  state: { status: 'authorized' as const, session },
  retry: () => {},
  failClosed: () => {},
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthContext.Provider value={auth}>
      <AuthorizationContext.Provider value={authorization}>
        <DashboardQueryProvider>
          <OrderOperationProvider>
            <OrderListProvider>
              <MemoryRouter initialEntries={['/orders']}>
                <div className="order-visual-label">
                  SYNTHETIC LOCAL VISUAL FIXTURE — NO FIREBASE CONNECTION
                </div>
                <Routes>
                  <Route
                    element={
                      <AdminLayout
                        groups={permittedNavigation(session.scopes)}
                        staging
                        identityLabel="Synthetic administrator"
                        onSignOut={() => {}}
                      />
                    }
                  >
                    <Route
                      path="/orders"
                      element={
                        <PermissionGate permission="orders">
                          <OrdersPage />
                        </PermissionGate>
                      }
                    />
                    <Route
                      path="/orders/:orderId"
                      element={
                        <PermissionGate permission="orders">
                          <OrderDetailPage />
                        </PermissionGate>
                      }
                    />
                  </Route>
                </Routes>
              </MemoryRouter>
            </OrderListProvider>
          </OrderOperationProvider>
        </DashboardQueryProvider>
      </AuthorizationContext.Provider>
    </AuthContext.Provider>
  </StrictMode>,
);
