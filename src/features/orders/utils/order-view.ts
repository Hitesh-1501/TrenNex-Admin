import type {
  OrderAction,
  OrderListRequest,
  OrderStatus,
  OrderResolutionAction,
} from '../schemas/orders.schema';
import { STAGING_PROJECT_ID } from '@/config/environment';

export type OrderFilters = {
  status:
    | ''
    | OrderStatus
    | 'RETURN_REQUESTED'
    | 'RETURN_APPROVED'
    | 'RETURN_REJECTED'
    | 'RETURN_RECEIVED';
  from: string;
  through: string;
};

export const emptyOrderFilters: OrderFilters = {
  status: '',
  from: '',
  through: '',
};

export const orderStatuses: readonly OrderStatus[] = [
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];
export const orderFilterStatuses: readonly OrderFilters['status'][] = [
  ...orderStatuses,
  'RETURN_REQUESTED',
  'RETURN_APPROVED',
  'RETURN_REJECTED',
  'RETURN_RECEIVED',
];
const fulfillmentStatuses: readonly OrderStatus[] = orderStatuses.filter(
  (status) => status !== 'CANCELLED',
);
export const orderActionStatus: Record<OrderAction, OrderStatus> = {
  MARK_PACKED: 'PACKED',
  MARK_SHIPPED: 'SHIPPED',
  MARK_IN_TRANSIT: 'IN_TRANSIT',
  MARK_OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  MARK_DELIVERED: 'DELIVERED',
};
export function orderStatusLabel(status: string): string {
  return status
    .split('_')
    .map((part) => part[0] + part.slice(1).toLowerCase())
    .join(' ');
}
export function orderActionLabel(action: OrderAction): string {
  return `Mark as ${orderStatusLabel(orderActionStatus[action]).toLowerCase()}`;
}
export function resolutionActionLabel(action: OrderResolutionAction): string {
  return {
    CANCEL_ORDER: 'Cancel order',
    APPROVE_RETURN: 'Approve return',
    REJECT_RETURN: 'Reject return',
    CONFIRM_RETURN: 'Confirm returned merchandise',
  }[action];
}
export function orderHasReached(
  status: OrderStatus,
  action: OrderAction,
): boolean {
  return (
    fulfillmentStatuses.indexOf(status) >=
    fulfillmentStatuses.indexOf(orderActionStatus[action])
  );
}

const day = 86_400_000;
const dateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

export function orderMoney(minor: number | null): string {
  if (minor === null) return 'Unavailable';
  const exact = BigInt(minor);
  return `₹${(exact / 100n).toLocaleString('en-IN')}.${String(exact % 100n).padStart(2, '0')}`;
}

export function orderTime(value: string | null): string {
  return value === null
    ? 'Unavailable'
    : `${dateTime.format(new Date(value))} IST`;
}

function utcDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const stamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(stamp) &&
    new Date(stamp).toISOString().slice(0, 10) === value
    ? stamp
    : null;
}

export function orderFilterRequest(filters: OrderFilters): {
  request: Omit<OrderListRequest, 'cursor'> | null;
  errors: { from?: string; through?: string };
} {
  const request: Omit<OrderListRequest, 'cursor'> = { limit: 25 };
  if (filters.status.startsWith('RETURN_'))
    request.returnState = filters.status.slice(7) as NonNullable<
      OrderListRequest['returnState']
    >;
  else if (filters.status) request.status = filters.status as OrderStatus;
  if (!filters.from && !filters.through) return { request, errors: {} };
  const errors: { from?: string; through?: string } = {};
  if (!filters.from) errors.from = 'Enter a start date.';
  if (!filters.through) errors.through = 'Enter an end date.';
  const from = filters.from ? utcDay(filters.from) : null;
  const through = filters.through ? utcDay(filters.through) : null;
  if (filters.from && from === null) errors.from = 'Enter a valid UTC date.';
  if (filters.through && through === null)
    errors.through = 'Enter a valid UTC date.';
  if (from !== null && through !== null) {
    const duration = through + day - from;
    if (duration <= 0) errors.through = 'End date must not precede start date.';
    else if (duration > 366 * day)
      errors.through = 'Choose at most 366 calendar days.';
    else if (filters.through === '9999-12-31') {
      errors.through = 'End date exceeds the supported range.';
    } else {
      request.placedFrom = new Date(from).toISOString();
      request.placedBefore = new Date(through + day).toISOString();
    }
  }
  return Object.keys(errors).length
    ? { request: null, errors }
    : { request, errors };
}

export function orderImageUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const bucket = `${STAGING_PROJECT_ID}.firebasestorage.app`;
    const legacyBucket = `${STAGING_PROJECT_ID}.appspot.com`;
    const allowed = [bucket, legacyBucket];
    const match =
      url.hostname === 'firebasestorage.googleapis.com'
        ? allowed.some((name) => url.pathname.startsWith(`/v0/b/${name}/o/`))
        : url.hostname === 'storage.googleapis.com' &&
          allowed.some((name) => url.pathname.startsWith(`/${name}/`));
    const approvedOrigin =
      url.origin === 'https://firebasestorage.googleapis.com' ||
      url.origin === 'https://storage.googleapis.com';
    return approvedOrigin &&
      !url.username &&
      !url.password &&
      !url.hash &&
      match
      ? url.href
      : null;
  } catch {
    return null;
  }
}
