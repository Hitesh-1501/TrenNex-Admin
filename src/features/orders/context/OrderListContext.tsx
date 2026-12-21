import { useState, type ReactNode } from 'react';
import { emptyOrderFilters, type OrderFilters } from '../utils/order-view';
import { OrderListContext } from './order-list-context';

/** Mounted inside the session-keyed layout; never persisted to browser storage. */
export function OrderListProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<OrderFilters>(emptyOrderFilters);
  const [page, setPage] = useState(0);
  const [offset, setOffset] = useState(0);
  return (
    <OrderListContext.Provider
      value={{ filters, page, offset, setFilters, setPage, setOffset }}
    >
      {children}
    </OrderListContext.Provider>
  );
}
