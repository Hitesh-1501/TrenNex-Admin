import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useAuth } from '@/features/auth';
import { useAuthorization } from '@/features/authorization';
import {
  OrderFailure,
  getOrder,
  listOrderEvents,
  listOrders,
} from '../services/orders.service';
import type { OrderListRequest } from '../schemas/orders.schema';
import { orderKey } from '../utils/order-keys';

export function useOrderSession() {
  const { session: identity } = useAuth();
  const { state } = useAuthorization();
  return state.status === 'authorized' &&
    state.session.uid === identity.user?.uid &&
    state.session.scopes.includes('orders')
    ? state.session
    : null;
}
function useFailClosed(error: unknown) {
  const { failClosed } = useAuthorization();
  useEffect(() => {
    if (
      error instanceof OrderFailure &&
      (error.kind === 'denied' || error.kind === 'expired')
    )
      failClosed(error.kind);
  }, [error, failClosed]);
}
export function useOrderList(filters: Omit<OrderListRequest, 'cursor'>) {
  const session = useOrderSession();
  const query = useInfiniteQuery({
    queryKey: session
      ? orderKey(session, STAGING_PROJECT_ID, 'list', filters)
      : ['adminOrders', 'inactive', 'list'],
    enabled: Boolean(session),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listOrders(
        { ...filters, ...(pageParam ? { cursor: pageParam } : {}) },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor ?? undefined,
    maxPages: 5,
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return { session, query };
}
export function useOrderDetail(orderId: string | null) {
  const session = useOrderSession();
  const query = useQuery({
    queryKey:
      session && orderId
        ? orderKey(session, STAGING_PROJECT_ID, 'detail', orderId)
        : ['adminOrders', 'inactive', 'detail'],
    enabled: Boolean(session && orderId),
    queryFn: ({ signal }) => getOrder(orderId!, signal),
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return query;
}
export function useOrderEvents(orderId: string | null) {
  const session = useOrderSession();
  const query = useInfiniteQuery({
    queryKey:
      session && orderId
        ? orderKey(session, STAGING_PROJECT_ID, 'events', orderId)
        : ['adminOrders', 'inactive', 'events'],
    enabled: Boolean(session && orderId),
    initialPageParam: '' as string,
    queryFn: ({ pageParam, signal }) =>
      listOrderEvents(
        {
          orderId: orderId!,
          limit: 25,
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    getNextPageParam: (page) => page.result.nextCursor ?? undefined,
    maxPages: 5,
    retry: false,
    refetchOnMount: false,
    refetchInterval: false,
  });
  useFailClosed(query.error);
  return query;
}
