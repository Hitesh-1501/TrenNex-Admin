import {
  orderReconciliationResponseSchema,
  orderTransitionRequestSchema,
  type OrderTransitionRequest,
} from '../schemas/orders.schema';
import { orderActionStatus } from './order-view';

export type OrderAttempt = Readonly<{
  request: Readonly<OrderTransitionRequest>;
}>;

/** The caller supplies one operation ID; this helper never replaces it. */
export function beginOrderAttempt(
  request: OrderTransitionRequest,
): OrderAttempt {
  return {
    request: Object.freeze(orderTransitionRequestSchema.parse(request)),
  };
}
export function sameOrderAttempt(
  attempt: OrderAttempt,
  request: OrderTransitionRequest,
): boolean {
  const next = orderTransitionRequestSchema.safeParse(request);
  return (
    next.success &&
    Object.keys(attempt.request).every(
      (key) =>
        attempt.request[key as keyof OrderTransitionRequest] ===
        next.data[key as keyof OrderTransitionRequest],
    )
  );
}
export function applyOrderRecovery(attempt: OrderAttempt, response: unknown) {
  const parsed = orderReconciliationResponseSchema.parse(response);
  if (parsed.result.state === 'UNCONFIRMED')
    return { state: 'PENDING' as const, attempt };
  const result = parsed.result.result;
  if (
    result.orderId !== attempt.request.orderId ||
    result.revision !== attempt.request.expectedRevision + 1 ||
    result.status !== orderActionStatus[attempt.request.action]
  )
    throw new Error(
      'Trusted recovery did not match the original order attempt.',
    );
  return { state: 'COMMITTED' as const, result };
}
