import { Route, Routes } from 'react-router';
import { UnauthorizedState } from '@/components/feedback/states';
import OverviewPage from '@/features/overview/OverviewPage';
import {
  FeaturePreview,
  LoginPreview,
  NotFoundPage,
} from '@/features/preview/PreviewPages';
import ComponentShowcase from '@/features/showcase/ComponentShowcase';
import AdminLayout from '@/layouts/AdminLayout';
import { previewRoutes } from '@/routes/navigation';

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
