import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from '@/features/auth';
import {
  AccessDeniedPage,
  AuthorizationError,
  AuthorizationLoading,
  ProtectedPlaceholderPage,
  useAuthorization,
} from '@/features/authorization';
import { DashboardPage } from '@/features/dashboard';
import { CategoriesPage } from '@/features/categories';
import { BrandsPage } from '@/features/brands';
import { ProductsPage, ProductDetailPage } from '@/features/products';
import { MediaPage } from '@/features/media';
import { ReviewsPage, ReviewDetailPage } from '@/features/reviews';
import { InventoryPage } from '@/features/inventory';
import {
  OrderDetailPage,
  OrderListProvider,
  OrdersPage,
} from '@/features/orders';
import {
  BannersPage,
  BannerDetailPage,
  BannerOperationProvider,
  MarketingOperationProvider,
  CampaignsPage,
  CampaignDetailPage,
  CouponsPage,
  CouponDetailPage,
  HomeSectionsPage,
  HomeSectionDetailPage,
} from '@/features/marketing';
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
  if (state.status !== 'authorized' || state.session.uid !== identity.user?.uid)
    return <AuthorizationLoading />;

  const groups = permittedNavigation(state.session.scopes);
  const sessionKey = `${state.session.uid}:${state.session.grantVersion}:${[...state.session.scopes].sort().join(',')}`;
  return (
    <Routes>
      <Route
        element={
          <BannerOperationProvider key={sessionKey} session={state.session}>
            <MarketingOperationProvider
              key={sessionKey}
              session={state.session}
            >
              <OrderListProvider key={sessionKey}>
                <AdminLayout
                  key={sessionKey}
                  groups={groups}
                  staging
                  identityLabel={identity.user?.email ?? state.session.uid}
                  onSignOut={() => {
                    void signOut();
                  }}
                />
              </OrderListProvider>
            </MarketingOperationProvider>
          </BannerOperationProvider>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route
          path="/orders"
          element={
            <PermissionGate permission="orders">
              <OrdersPage />
            </PermissionGate>
          }
        />
        <Route
          path="/reviews"
          element={
            <PermissionGate permission="reviews">
              <ReviewsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/reviews/:reviewId"
          element={
            <PermissionGate permission="reviews">
              <ReviewDetailPage />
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
        <Route
          path="/products"
          element={
            <PermissionGate permission="catalog">
              <ProductsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/products/:productId"
          element={
            <PermissionGate permission="catalog">
              <ProductDetailPage />
            </PermissionGate>
          }
        />
        <Route
          path="/categories"
          element={
            <PermissionGate permission="catalog">
              <CategoriesPage />
            </PermissionGate>
          }
        />
        <Route
          path="/brands"
          element={
            <PermissionGate permission="catalog">
              <BrandsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/media"
          element={
            <PermissionGate permission="media">
              <MediaPage />
            </PermissionGate>
          }
        />
        <Route
          path="/inventory"
          element={
            <PermissionGate permission="inventory">
              <InventoryPage />
            </PermissionGate>
          }
        />
        <Route
          path="/banners"
          element={
            <PermissionGate permission="promotions">
              <BannersPage />
            </PermissionGate>
          }
        />
        <Route
          path="/banners/:bannerId"
          element={
            <PermissionGate permission="promotions">
              <BannerDetailPage />
            </PermissionGate>
          }
        />
        <Route
          path="/promotions"
          element={
            <PermissionGate permission="promotions">
              <CampaignsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/promotions/:campaignId"
          element={
            <PermissionGate permission="promotions">
              <CampaignDetailPage />
            </PermissionGate>
          }
        />
        <Route
          path="/coupons"
          element={
            <PermissionGate permission="promotions">
              <CouponsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/coupons/:couponId"
          element={
            <PermissionGate permission="promotions">
              <CouponDetailPage />
            </PermissionGate>
          }
        />
        <Route
          path="/home-sections"
          element={
            <PermissionGate permission="promotions">
              <HomeSectionsPage />
            </PermissionGate>
          }
        />
        <Route
          path="/home-sections/:sectionId"
          element={
            <PermissionGate permission="promotions">
              <HomeSectionDetailPage />
            </PermissionGate>
          }
        />
        {previewRoutes
          .filter(
            (item) =>
              item.permission &&
              item.path !== '/categories' &&
              item.path !== '/brands' &&
              item.path !== '/products' &&
              item.path !== '/media' &&
              item.path !== '/inventory' &&
              item.path !== '/banners' &&
              item.path !== '/promotions' &&
              item.path !== '/coupons' &&
              item.path !== '/home-sections' &&
              item.path !== '/orders',
          )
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
