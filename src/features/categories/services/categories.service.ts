import {
  callCatalog,
  categoryListSchema,
  categoryMutationSchema,
} from '@/lib/catalog/catalog';

export type CategoryFilters = {
  active?: boolean;
  parentId?: string | null;
  cursor?: string;
  limit?: number;
};
export type CategoryPatch = {
  name?: string;
  description?: string;
  sortOrder?: number;
  parentId?: string | null;
  iconSourceCategoryId?: string;
  iconMediaAssetId?: string;
};
export type SaveCategory = {
  categoryId?: string;
  expectedRevision?: number;
  operationId: string;
  patch: CategoryPatch;
};
export type SetCategoryActive = {
  categoryId: string;
  expectedRevision: number;
  operationId: string;
  active: boolean;
};
export const listCategories = (
  request: CategoryFilters,
  signal?: AbortSignal,
) => callCatalog('listAdminCategories', request, categoryListSchema, signal);
export const saveCategory = (request: SaveCategory) =>
  callCatalog('saveAdminCategory', request, categoryMutationSchema);
export const setCategoryActive = (request: SetCategoryActive) =>
  callCatalog('setAdminCategoryActive', request, categoryMutationSchema);
