import { callCatalog } from '@/lib/catalog/catalog';
import {
  bannerDestinationsSchema,
  bannerDetailSchema,
  bannerListSchema,
  bannerMutationSchema,
  bannerOperationSchema,
  type BannerDestination,
} from '../schemas/banner.schema';

export type BannerFilters = {
  status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'LEGACY_ACTIVE';
  active?: boolean;
  placement?: 'HOME_HERO';
  limit?: number;
  cursor?: string;
};
export type SaveBanner = {
  operationId: string;
  bannerId?: string;
  expectedRevision: number;
  title: string;
  subtitle: string;
  altText: string;
  mediaAssetId: string;
  placement: 'HOME_HERO';
  destination: BannerDestination;
  sortOrder: number;
  startAt: string | null;
  endAt: string | null;
};
export type TransitionBanner = {
  operationId: string;
  bannerId: string;
  expectedRevision: number;
  active?: boolean;
};

export const listBanners = (filters: BannerFilters, signal?: AbortSignal) =>
  callCatalog('listAdminBanners', filters, bannerListSchema, signal);
export const getBanner = (bannerId: string, signal?: AbortSignal) =>
  callCatalog('getAdminBanner', { bannerId }, bannerDetailSchema, signal);
export const saveBanner = (input: SaveBanner) =>
  callCatalog('saveAdminBanner', input, bannerMutationSchema);
export const publishBanner = (input: TransitionBanner) =>
  callCatalog('publishAdminBanner', input, bannerMutationSchema);
export const setBannerActive = (input: TransitionBanner) =>
  callCatalog('setAdminBannerActive', input, bannerMutationSchema);
export const archiveBanner = (input: TransitionBanner) =>
  callCatalog('archiveAdminBanner', input, bannerMutationSchema);
export const reconcileBannerOperation = (operationId: string) =>
  callCatalog(
    'reconcileAdminMarketingOperation',
    { operationId },
    bannerOperationSchema,
  );
export const listBannerDestinations = (
  type: 'PRODUCT' | 'CATEGORY' | 'BRAND',
  cursor?: string,
  signal?: AbortSignal,
) =>
  callCatalog(
    'listAdminBannerDestinations',
    { type, limit: 20, ...(cursor ? { cursor } : {}) },
    bannerDestinationsSchema,
    signal,
  );
