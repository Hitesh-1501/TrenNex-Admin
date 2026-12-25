import { z } from 'zod';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';
import {
  orderDetailRequestSchema,
  orderDetailResponseSchema,
  orderEventsRequestSchema,
  orderEventsResponseSchema,
  orderListRequestSchema,
  orderListResponseSchema,
  orderReconciliationRequestSchema,
  orderReconciliationResponseSchema,
  orderTransitionRequestSchema,
  orderTransitionResponseSchema,
  orderResolutionRequestSchema,
  orderResolutionResponseSchema,
  orderResolutionReconciliationSchema,
  type OrderResolutionRequest,
  type OrderEventsRequest,
  type OrderListRequest,
  type OrderTransitionRequest,
} from '../schemas/orders.schema';

export type OrderFailureKind =
  | 'expired'
  | 'denied'
  | 'validation'
  | 'invalid-response'
  | 'not-found'
  | 'conflict'
  | 'restricted'
  | 'identity'
  | 'busy'
  | 'offline'
  | 'uncertain';
export class OrderFailure extends Error {
  constructor(public readonly kind: OrderFailureKind) {
    super(kind);
  }
}
export function orderMessage(error: unknown): string {
  const kind = error instanceof OrderFailure ? error.kind : 'uncertain';
  return {
    expired: 'Your session expired. Sign in again.',
    denied: 'Your order access is no longer available.',
    validation: 'Review the order request and try again.',
    'invalid-response':
      'The server returned unexpected order data. No change is confirmed.',
    'not-found': 'This order was not found.',
    conflict: 'The order changed. Refresh before another action.',
    restricted: 'This order cannot be changed in its current state.',
    identity: 'This operation ID is already used for another request.',
    busy: 'The order service is busy. Try again later.',
    offline: 'You are offline. Reconnect before trying again.',
    uncertain:
      'The operation outcome is unconfirmed. Check trusted status before another action.',
  }[kind];
}
/** Read failures must never imply that a lifecycle mutation was attempted. */
export function orderReadMessage(error: unknown): string {
  const kind = error instanceof OrderFailure ? error.kind : 'uncertain';
  return {
    expired: 'Your session expired. Sign in again.',
    denied: 'Your order access is no longer available.',
    validation: 'The order request was rejected. Refresh and try again.',
    'invalid-response':
      'The service returned order data that did not match the approved contract.',
    'not-found': 'Order data is unavailable. Try again later.',
    conflict: 'Order data changed. Refresh and try again.',
    restricted: 'Order data is unavailable. Try again later.',
    identity: 'Order data is unavailable. Try again later.',
    busy: 'The order service is busy. Try again later.',
    offline: 'You are offline. Reconnect and try again.',
    uncertain: 'Could not load order data. Try again later.',
  }[kind];
}
function classify(error: unknown): OrderFailure {
  if (error instanceof OrderFailure) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  const kinds: Record<string, OrderFailureKind> = {
    'functions/unauthenticated': 'expired',
    'functions/permission-denied': 'denied',
    'functions/invalid-argument': 'validation',
    'functions/not-found': 'not-found',
    'functions/aborted': 'conflict',
    'functions/failed-precondition': 'restricted',
    'functions/already-exists': 'identity',
    'functions/resource-exhausted': 'busy',
  };
  if (kinds[code]) return new OrderFailure(kinds[code]);
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return new OrderFailure('offline');
  return new OrderFailure('uncertain');
}
async function callOrder<Req, Res>(
  name: string,
  request: Req,
  requestSchema: z.ZodType<Req>,
  responseSchema: z.ZodType<Res>,
  signal?: AbortSignal,
  raw: Record<string, unknown> = import.meta.env,
): Promise<Res> {
  const input = requestSchema.safeParse(request);
  if (!input.success) throw new OrderFailure('validation');
  if (signal?.aborted) throw new OrderFailure('uncertain');
  let data: unknown;
  try {
    const { functions, sdk } = await getStagingFirebaseFunctions(raw);
    if (signal?.aborted) throw new OrderFailure('uncertain');
    data = (
      await sdk.httpsCallable<Req, unknown>(functions, name, {
        timeout: 60000,
      })(input.data)
    ).data;
  } catch (error) {
    throw classify(error);
  }
  if (signal?.aborted) throw new OrderFailure('uncertain');
  const output = responseSchema.safeParse(data);
  if (!output.success) throw new OrderFailure('invalid-response');
  return output.data;
}

export const listOrders = (request: OrderListRequest, signal?: AbortSignal) =>
  callOrder(
    'listAdminOrders',
    request,
    orderListRequestSchema,
    orderListResponseSchema,
    signal,
  );
export async function getOrder(orderId: string, signal?: AbortSignal) {
  const response = await callOrder(
    'getAdminOrder',
    { orderId },
    orderDetailRequestSchema,
    orderDetailResponseSchema,
    signal,
  );
  if (response.result.order.id !== orderId)
    throw new OrderFailure('invalid-response');
  return response;
}
export async function listOrderEvents(
  request: OrderEventsRequest,
  signal?: AbortSignal,
) {
  const response = await callOrder(
    'listAdminOrderEvents',
    request,
    orderEventsRequestSchema,
    orderEventsResponseSchema,
    signal,
  );
  if (response.result.events.some((event) => event.orderId !== request.orderId))
    throw new OrderFailure('invalid-response');
  return response;
}
export async function transitionOrder(request: OrderTransitionRequest) {
  const response = await callOrder(
    'transitionAdminOrder',
    request,
    orderTransitionRequestSchema,
    orderTransitionResponseSchema,
  );
  if (
    response.result.orderId !== request.orderId ||
    response.result.revision !== request.expectedRevision + 1
  )
    throw new OrderFailure('invalid-response');
  return response;
}
export const reconcileOrderOperation = (operationId: string) =>
  callOrder(
    'reconcileAdminOrderOperation',
    { operationId },
    orderReconciliationRequestSchema,
    orderReconciliationResponseSchema,
  );
export async function resolveOrder(request: OrderResolutionRequest) {
  const response = await callOrder(
    'resolveAdminOrder',
    request,
    orderResolutionRequestSchema,
    orderResolutionResponseSchema,
  );
  if (
    response.result.orderId !== request.orderId ||
    response.result.revision !== request.expectedRevision + 1
  )
    throw new OrderFailure('invalid-response');
  return response;
}
export const reconcileOrderResolution = (operationId: string) =>
  callOrder(
    'reconcileAdminOrderResolution',
    { operationId },
    orderReconciliationRequestSchema,
    orderResolutionReconciliationSchema,
  );
