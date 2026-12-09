import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type {
  Brand,
  Category,
  ProductDetail,
  VariantDetail,
  VariantSummary,
} from '@/lib/catalog/catalog';

export type CatalogAttemptSlot =
  | 'categorySave'
  | 'brandSave'
  | 'categoryActive'
  | 'brandActive'
  | 'productSave'
  | 'variantSave'
  | 'variantActive'
  | 'productPublish'
  | 'productArchive';
export type CatalogAttempt = {
  owner: string;
  signature: string;
  operationId: string;
  request: object;
  record:
    Category | Brand | ProductDetail | VariantDetail | VariantSummary | null;
  status: 'pending' | 'uncertain';
};

export type Status = 'all' | 'active' | 'inactive';
export type CategoryView = {
  active: Status;
  parent: string;
  cursors: string[];
  page: number;
};
export type BrandView = { active: Status; cursors: string[]; page: number };
export type ProductView = {
  status: 'all' | 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  categoryId: string;
  brandId: string;
  order: 'updatedDesc' | 'nameAsc';
  search: string;
  cursors: string[];
  page: number;
};
export type VariantView = { active: Status; cursors: string[]; page: number };
export const initialCategories: CategoryView = {
  active: 'active',
  parent: 'all',
  cursors: [''],
  page: 0,
};
export const initialBrands: BrandView = {
  active: 'active',
  cursors: [''],
  page: 0,
};
export const initialProducts: ProductView = {
  status: 'ACTIVE',
  categoryId: '',
  brandId: '',
  order: 'updatedDesc',
  search: '',
  cursors: [''],
  page: 0,
};
type Value = {
  categories: CategoryView;
  setCategories: Dispatch<SetStateAction<CategoryView>>;
  brands: BrandView;
  setBrands: Dispatch<SetStateAction<BrandView>>;
  products: ProductView;
  setProducts: Dispatch<SetStateAction<ProductView>>;
  variantViews: Record<string, VariantView>;
  setVariantViews: Dispatch<SetStateAction<Record<string, VariantView>>>;
  attempts: Partial<Record<CatalogAttemptSlot, CatalogAttempt>>;
  recordAttempt: (slot: CatalogAttemptSlot, attempt: CatalogAttempt) => void;
  settleAttempt: (
    slot: CatalogAttemptSlot,
    operationId: string,
    status: 'uncertain' | null,
  ) => void;
};
export const CatalogViewContext = createContext<Value | null>(null);
export function useCatalogView() {
  const value = useContext(CatalogViewContext);
  if (!value) throw new Error('Catalog view provider is unavailable.');
  return value;
}
