import {
  callCatalog,
  variantListSchema,
  variantDetailResponseSchema,
  variantMutationSchema,
} from '@/lib/catalog/catalog';

export type VariantFilters = {
  productId: string;
  limit?: number;
  cursor?: string;
  active?: boolean;
};
export type VariantPatch = {
  sku?: string;
  name?: string;
  attributes?: Record<string, string>;
  priceMinor?: number;
  mrpMinor?: number;
  sortOrder?: number;
  approvedMediaRef?: { sourceProductId: string; sourceVariantId?: string };
  approvedMediaAssetId?: string;
};
export type SaveVariant = {
  productId: string;
  variantId?: string;
  expectedRevision?: number;
  operationId: string;
  patch: VariantPatch;
};
export type SetVariantActive = {
  productId: string;
  variantId: string;
  expectedRevision: number;
  operationId: string;
  active: boolean;
};
export const listVariants = (request: VariantFilters, signal?: AbortSignal) =>
  callCatalog('listAdminVariants', request, variantListSchema, signal);
export const getVariant = (
  productId: string,
  variantId: string,
  signal?: AbortSignal,
) =>
  callCatalog(
    'getAdminVariant',
    { productId, variantId },
    variantDetailResponseSchema,
    signal,
  );
export const saveVariant = (request: SaveVariant) =>
  callCatalog('saveAdminVariant', request, variantMutationSchema);
export const setVariantActive = (request: SetVariantActive) =>
  callCatalog('setAdminVariantActive', request, variantMutationSchema);
