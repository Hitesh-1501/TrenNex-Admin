import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { DashboardOptions } from '../types/dashboard.types';

export const DashboardFiltersContext = createContext<{
  options: DashboardOptions;
  setOptions: Dispatch<SetStateAction<DashboardOptions>>;
} | null>(null);

export function useDashboardFilters() {
  const value = useContext(DashboardFiltersContext);
  if (!value) throw new Error('DashboardFiltersProvider is required.');
  return value;
}
