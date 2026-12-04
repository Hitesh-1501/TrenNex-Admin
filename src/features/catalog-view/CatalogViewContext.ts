import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { Brand, Category } from '@/lib/catalog/catalog';

export type CatalogAttemptSlot =
  'categorySave' | 'brandSave' | 'categoryActive' | 'brandActive';
export type CatalogAttempt = {
  owner: string;
  signature: string;
  operationId: string;
  request: object;
  record: Category | Brand | null;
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
export const initialCategories: CategoryView = {
  active: 'all',
  parent: 'all',
  cursors: [''],
  page: 0,
};
export const initialBrands: BrandView = {
  active: 'all',
  cursors: [''],
  page: 0,
};
type Value = {
  categories: CategoryView;
  setCategories: Dispatch<SetStateAction<CategoryView>>;
  brands: BrandView;
  setBrands: Dispatch<SetStateAction<BrandView>>;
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
