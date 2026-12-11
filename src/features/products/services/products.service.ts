import {
  callCatalog,
  productDetailResponseSchema,
  productListSchema,
  catalogReferencesSchema,
  productReadinessSchema,
} from '@/lib/catalog/catalog';

export type ProductFilters = {
  limit?: number;
  cursor?: string;
  status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  categoryId?: string;
  brandId?: string;
  order?: 'updatedDesc' | 'nameAsc';
  searchPrefix?: string;
};
export type ProductPatch = {
  productType?: 'SIMPLE' | 'VARIABLE';
  simpleVariant?: { sku: string; priceMinor: number; mrpMinor: number };
  name?: string;
  shortDescription?: string;
  description?: string;
  categoryId?: string;
  brandId?: string;
  tags?: string[];
  shippingInformation?: string;
  warrantyInformation?: string;
  returnPolicy?: string;
  specifications?: Record<string, string>;
  featured?: boolean;
  newArrival?: boolean;
  sortOrder?: number;
  approvedMediaRef?: { sourceProductId: string };
  approvedMediaAssetIds?: string[];
};
export type SaveProduct = {
  productId?: string;
  expectedRevision?: number;
  operationId: string;
  patch: ProductPatch;
};
export const listProducts = (request: ProductFilters, signal?: AbortSignal) =>
  callCatalog('listAdminProducts', request, productListSchema, signal);
export const getProduct = (productId: string, signal?: AbortSignal) =>
  callCatalog(
    'getAdminProduct',
    { productId },
    productDetailResponseSchema,
    signal,
  );
export const getCatalogReferences = (
  categoryIds: string[],
  brandIds: string[],
  signal?: AbortSignal,
) =>
  callCatalog(
    'getAdminCatalogReferences',
    { categoryIds, brandIds },
    catalogReferencesSchema,
    signal,
  );
export const saveProduct = (request: SaveProduct) =>
  callCatalog('saveAdminProduct', request, productDetailResponseSchema);
export type ProductTransition = {
  productId: string;
  expectedRevision: number;
  operationId: string;
};
export const publishProduct = (request: ProductTransition) =>
  callCatalog('publishAdminProduct', request, productDetailResponseSchema);
export const archiveProduct = (request: ProductTransition) =>
  callCatalog('archiveAdminProduct', request, productDetailResponseSchema);
export const getProductReadiness = (productId: string, signal?: AbortSignal) =>
  callCatalog(
    'getAdminProductReadiness',
    { productId },
    productReadinessSchema,
    signal,
  );
