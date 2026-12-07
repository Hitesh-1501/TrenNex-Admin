import {
  callCatalog,
  brandListSchema,
  brandMutationSchema,
} from '@/lib/catalog/catalog';

export type BrandFilters = {
  active?: boolean;
  cursor?: string;
  limit?: number;
};
export type BrandPatch = {
  name?: string;
  description?: string;
  sortOrder?: number;
  logoMediaAssetId?: string;
};
export type SaveBrand = {
  brandId?: string;
  expectedRevision?: number;
  operationId: string;
  patch: BrandPatch;
};
export type SetBrandActive = {
  brandId: string;
  expectedRevision: number;
  operationId: string;
  active: boolean;
};
export const listBrands = (request: BrandFilters, signal?: AbortSignal) =>
  callCatalog('listAdminBrands', request, brandListSchema, signal);
export const saveBrand = (request: SaveBrand) =>
  callCatalog('saveAdminBrand', request, brandMutationSchema);
export const setBrandActive = (request: SetBrandActive) =>
  callCatalog('setAdminBrandActive', request, brandMutationSchema);
