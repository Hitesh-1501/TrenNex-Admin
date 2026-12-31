import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { UnauthorizedState } from '@/components/feedback/states';
import { resolveEnvironment } from '@/config/environment';
import {
  AppCheckSetupError,
  resolveAppCheckConfig,
} from '@/lib/firebase/app-check';
import OverviewPage from '@/features/overview/OverviewPage';
import {
  FeaturePreview,
  LoginPreview,
  NotFoundPage,
} from '@/features/preview/PreviewPages';
import ComponentShowcase from '@/features/showcase/ComponentShowcase';
import AdminLayout from '@/layouts/AdminLayout';
import { previewRoutes } from '@/config/navigation';

const AuthenticationGate = lazy(() => import('@/routes/AuthenticationGate'));

const descriptions: Record<string, string> = {
  Products: 'A deliberate home for product information and variants.',
  Categories: 'Shape the paths customers use to discover the catalog.',
  Brands: 'Keep every brand story consistent across the storefront.',
  Inventory: 'Track availability and movement with confidence.',
  'Media library': 'Organize the imagery that supports the catalog.',
  Orders: 'Follow each order through its next meaningful step.',
  Promotions: 'Coordinate campaigns and featured placements.',
  'Audit logs': 'Review the trail behind privileged actions.',
};

export default function App() {
  let mode:
    'local-preview' | 'staging-foundation' | 'c7-staging' | 'demo-emulator';
  let setupMessage =
    'The staging Web configuration is invalid. Contact the administrator.';
  try {
    mode = resolveEnvironment(import.meta.env).mode;
    if (
      mode === 'demo-emulator' &&
      !['localhost', '127.0.0.1'].includes(window.location.hostname)
    )
      throw new Error('Demo emulator requires a loopback browser origin.');
    resolveAppCheckConfig(import.meta.env, {
      isDev: import.meta.env.DEV,
      origin: window.location.origin,
    });
  } catch (error) {
    if (error instanceof AppCheckSetupError)
      setupMessage =
        'Staging App Check setup is invalid. Review its configuration.';
    return (
      <div className="auth-config-error" role="alert">
        <h1>Configuration unavailable.</h1>
        <p>{setupMessage}</p>
      </div>
    );
  }
  if (
    mode === 'staging-foundation' ||
    mode === 'c7-staging' ||
    mode === 'demo-emulator'
  ) {
    return (
      <Suspense
        fallback={
          <div className="auth-config-error" role="status">
            Loading secure access…
          </div>
        }
      >
        <AuthenticationGate />
      </Suspense>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={<LoginPreview />} />
      <Route element={<AdminLayout />}>
        <Route index element={<OverviewPage />} />
        {previewRoutes
          .filter((item) => item.path !== '/')
          .map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={
                <FeaturePreview
                  title={item.label}
                  milestone={item.milestone}
                  description={descriptions[item.label]}
                />
              }
            />
          ))}
        <Route path="/components" element={<ComponentShowcase />} />
        <Route path="/unauthorized" element={<UnauthorizedState />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
