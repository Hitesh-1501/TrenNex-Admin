import { createContext, useContext } from 'react';
import type { OrderFilters } from '../utils/order-view';

export type ListState = {
  filters: OrderFilters;
  page: number;
  offset: number;
  setFilters: (value: OrderFilters) => void;
  setPage: (value: number) => void;
  setOffset: (value: number) => void;
};

export const OrderListContext = createContext<ListState | null>(null);

export function useOrderListContext() {
  const value = useContext(OrderListContext);
  if (!value) throw new Error('Order list context is unavailable.');
  return value;
}
