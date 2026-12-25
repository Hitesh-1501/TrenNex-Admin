import {
  orderReconciliationResponseSchema,
  orderTransitionRequestSchema,
  type OrderTransitionRequest,
  orderResolutionRequestSchema,
  orderResolutionReconciliationSchema,
  type OrderResolutionRequest,
} from '../schemas/orders.schema';
import { orderActionStatus } from './order-view';

export type OrderRequest = OrderTransitionRequest | OrderResolutionRequest;
export type OrderAttempt<T extends OrderRequest = OrderRequest> = Readonly<{
  request: Readonly<T>;
}>;
export const isResolution = (
  request: OrderRequest,
): request is OrderResolutionRequest =>
  [
    'CANCEL_ORDER',
    'APPROVE_RETURN',
    'REJECT_RETURN',
    'CONFIRM_RETURN',
  ].includes(request.action);

/** The caller supplies one operation ID; this helper never replaces it. */
export function beginOrderAttempt<T extends OrderRequest>(
  request: T,
): OrderAttempt<T> {
  return {
    request: Object.freeze(
      isResolution(request)
        ? orderResolutionRequestSchema.parse(request)
        : orderTransitionRequestSchema.parse(request),
    ) as T,
  };
}
export function sameOrderAttempt(
  attempt: OrderAttempt,
  request: OrderRequest,
): boolean {
  const next = isResolution(request)
    ? orderResolutionRequestSchema.safeParse(request)
    : orderTransitionRequestSchema.safeParse(request);
  return (
    next.success &&
    Object.keys(attempt.request).length === Object.keys(next.data).length &&
    Object.keys(attempt.request).every(
      (key) =>
        attempt.request[key as keyof OrderRequest] ===
        next.data[key as keyof OrderRequest],
    )
  );
}
export function applyOrderRecovery(attempt: OrderAttempt, response: unknown) {
  const request = attempt.request;
  if (isResolution(request)) {
    const parsed = orderResolutionReconciliationSchema.parse(response);
    if (parsed.result.state === 'UNCONFIRMED')
      return { state: 'PENDING' as const, attempt };
    const result = parsed.result.result;
    const expected =
      request.action === 'CANCEL_ORDER'
        ? null
        : (
            {
              APPROVE_RETURN: 'APPROVED',
              REJECT_RETURN: 'REJECTED',
              CONFIRM_RETURN: 'RECEIVED',
            } as const
          )[request.action];
    if (
      result.orderId !== request.orderId ||
      result.revision !== request.expectedRevision + 1 ||
      result.status !==
        (request.action === 'CANCEL_ORDER' ? 'CANCELLED' : 'DELIVERED') ||
      result.returnState !== expected
    )
      throw new Error(
        'Trusted recovery did not match the original order attempt.',
      );
    return { state: 'COMMITTED' as const, result };
  }
  const shipment = orderTransitionRequestSchema.parse(request);
  const parsed = orderReconciliationResponseSchema.parse(response);
  if (parsed.result.state === 'UNCONFIRMED')
    return { state: 'PENDING' as const, attempt };
  const result = parsed.result.result;
  if (
    result.orderId !== request.orderId ||
    result.revision !== request.expectedRevision + 1 ||
    result.status !== orderActionStatus[shipment.action]
  )
    throw new Error(
      'Trusted recovery did not match the original order attempt.',
    );
  return { state: 'COMMITTED' as const, result };
}
