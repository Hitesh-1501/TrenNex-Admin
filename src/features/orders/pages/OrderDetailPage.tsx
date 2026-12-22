import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import {
  useOrderDetail,
  useOrderEvents,
  useOrderSession,
} from '../hooks/useOrders';
import { orderDetailRequestSchema } from '../schemas/orders.schema';
import { OrderFailure, orderReadMessage } from '../services/orders.service';
import { OrderItemImage } from '../components/OrderItemImage';
import { orderMoney, orderTime } from '../utils/order-view';
import { useOrderOperations } from '../context/order-operation-context';

type ReviewedOrder = {
  orderNumber: string;
  status: 'CONFIRMED';
  revision: number;
};

export function OrderDetailPage() {
  const { orderId = '' } = useParams();
  const valid = orderDetailRequestSchema.safeParse({ orderId }).success;
  const session = useOrderSession();
  const detail = useOrderDetail(valid ? orderId : null);
  const timeline = useOrderEvents(valid && detail.data ? orderId : null);
  const data = session ? detail.data?.result : null;
  const order = data?.order;
  const operations = useOrderOperations();
  const operation = operations.entries[orderId];
  const [reviewed, setReviewed] = useState<ReviewedOrder | null>(null);
  const confirming = useRef(false);
  const eligible = Boolean(
    session &&
    order?.status === 'CONFIRMED' &&
    order.revision < Number.MAX_SAFE_INTEGER &&
    data?.allowedActions.includes('MARK_PACKED') &&
    !data.readOnlyReason &&
    !operations.journalIssue &&
    !operation,
  );
  const unchanged = Boolean(
    reviewed &&
    eligible &&
    order &&
    reviewed.orderNumber === order.orderNumber &&
    reviewed.status === order.status &&
    reviewed.revision === order.revision,
  );
  const events =
    timeline.data?.pages.flatMap((page) => page.result.events) ?? [];
  const uniqueEvents = Array.from(
    new Map(events.map((event) => [event.eventId, event])).values(),
  );

  function refresh() {
    void detail.refetch();
    if (data) void timeline.refetch();
  }
  function confirmPacking() {
    if (
      confirming.current ||
      !unchanged ||
      !reviewed ||
      !session ||
      !data?.allowedActions.includes('MARK_PACKED') ||
      data.readOnlyReason
    )
      return;
    confirming.current = true;
    setReviewed(null);
    void operations.start(orderId, reviewed.revision).finally(() => {
      confirming.current = false;
    });
  }
  const operationNotice =
    operation && session && operation.actorUid === session.uid ? (
      <section
        className="surface order-operation"
        role="status"
        aria-live="polite"
      >
        <strong>
          {operation.phase === 'committed' ||
          operation.phase === 'committed-refresh-failed'
            ? 'Packing confirmed'
            : operation.phase === 'rejected'
              ? 'Packing not completed'
              : operation.phase === 'submitting'
                ? 'Packing in progress'
                : operation.phase === 'reconciling'
                  ? 'Checking operation status'
                  : 'Packing outcome unconfirmed'}
        </strong>
        <p>{operation.message}</p>
        {(operation.phase === 'unconfirmed' ||
          operation.phase === 'authorization-unavailable') && (
          <div className="catalog-form-actions">
            <Button
              variant="secondary"
              onClick={() => void operations.reconcile(orderId)}
            >
              Check operation status
            </Button>
            {session.grantVersion === operation.grantVersion &&
              !operation.restored &&
              [...session.scopes].sort().join(',') === operation.scopes &&
              operation.phase === 'unconfirmed' && (
                <Button
                  variant="secondary"
                  onClick={() => void operations.retry(orderId)}
                >
                  Retry exact request
                </Button>
              )}
          </div>
        )}
        {(operation.phase === 'committed-refresh-failed' ||
          operation.phase === 'rejected') && (
          <Button
            variant="secondary"
            onClick={() => {
              void detail.refetch().then((result) => {
                if (
                  !result.isError &&
                  result.data &&
                  (operation.phase === 'rejected' ||
                    (result.data.result.order.status === 'PACKED' &&
                      result.data.result.order.revision ===
                        operation.attempt.request.expectedRevision + 1))
                )
                  operations.dismiss(orderId);
              });
            }}
          >
            Refresh latest order
          </Button>
        )}
        {operation.phase === 'committed' && order?.status === 'PACKED' && (
          <Button variant="ghost" onClick={() => operations.dismiss(orderId)}>
            Dismiss confirmation
          </Button>
        )}
      </section>
    ) : null;

  return (
    <div className="page-stack catalog-page order-page">
      <header className="page-heading">
        <div>
          <Link className="product-back" to="/orders">
            ← Orders
          </Link>
          <span className="eyebrow">OPERATIONS / STAGING</span>
          <h1 className="order-wrap">{order?.orderNumber ?? 'Order detail'}</h1>
          <p>Trusted order snapshot and recorded lifecycle history.</p>
        </div>
        {valid && session && (
          <Button
            variant="secondary"
            busy={detail.isFetching || timeline.isFetching}
            busyLabel="Refreshing…"
            onClick={refresh}
          >
            Refresh
          </Button>
        )}
      </header>

      {valid && operationNotice}
      {valid && session && operations.journalIssue && (
        <section className="surface catalog-state" role="alert">
          <h2>Order recovery storage unavailable</h2>
          <p>
            New packing is paused because the local recovery journal cannot be
            verified. Existing operations may still be checked by trusted
            status.
          </p>
        </section>
      )}

      {!valid ? (
        <section className="surface catalog-state" role="alert">
          <h2>Invalid order link</h2>
          <p>Return to Orders and open a valid order.</p>
        </section>
      ) : !session ? (
        <section className="surface catalog-state" role="alert">
          Order access is unavailable.
        </section>
      ) : detail.isPending ? (
        <CatalogLoading label="Loading order detail" detail />
      ) : detail.isError ? (
        <section className="surface catalog-state" role="alert">
          <h2>
            {detail.error instanceof OrderFailure &&
            detail.error.kind === 'not-found'
              ? 'Order not found'
              : 'Order detail unavailable'}
          </h2>
          <p>{orderReadMessage(detail.error)}</p>
          <Button variant="secondary" onClick={() => void detail.refetch()}>
            Try again
          </Button>
        </section>
      ) : data && order ? (
        <>
          {detail.isFetching && (
            <p role="status" className="catalog-note">
              Refreshing order detail…
            </p>
          )}
          <section className="surface order-panel">
            <div className="order-section-heading">
              <h2>Order summary</h2>
              <span
                className={`status ${order.status === 'PACKED' ? 'status-success' : 'status-warning'}`}
              >
                {order.status === 'PACKED' ? 'Packed' : 'Confirmed'}
              </span>
            </div>
            {eligible && (
              <div className="order-action-area">
                <p>Purchased items ready for a trusted packing confirmation.</p>
                <Button
                  onClick={() =>
                    setReviewed({
                      orderNumber: order.orderNumber,
                      status: 'CONFIRMED',
                      revision: order.revision,
                    })
                  }
                >
                  Mark as packed
                </Button>
              </div>
            )}
            <dl className="order-facts">
              <div>
                <dt>Order number</dt>
                <dd className="order-wrap">{order.orderNumber}</dd>
              </div>
              <div>
                <dt>Placed</dt>
                <dd>{orderTime(order.placedAt)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{orderTime(order.updatedAt)}</dd>
              </div>
              <div>
                <dt>Purchased units</dt>
                <dd>
                  {order.itemCount === null ? 'Unavailable' : order.itemCount}
                </dd>
              </div>
            </dl>
            {data.readOnlyReason && (
              <p className="order-readonly">
                This order is available to review, but management actions are
                unavailable for its current record.
              </p>
            )}
          </section>

          <CatalogDialog
            open={reviewed !== null}
            onOpenChange={(open) => {
              if (!open) setReviewed(null);
            }}
            title="Confirm packing"
            description="Review the current order and confirm the purchased items have been packed."
          >
            <div className="order-packing-dialog">
              <p>
                Order{' '}
                <strong className="order-wrap">{reviewed?.orderNumber}</strong>
              </p>
              <p>
                Status: <strong>Confirmed → Packed</strong>
              </p>
              <p>
                Packing does not dispatch the order, collect payment or change
                its original pricing.
              </p>
              {!unchanged && (
                <p role="alert" className="catalog-error">
                  The order changed while this confirmation was open. Close and
                  review the latest order before packing.
                </p>
              )}
              <div className="catalog-form-actions">
                <Button variant="secondary" onClick={() => setReviewed(null)}>
                  Cancel
                </Button>
                <Button disabled={!unchanged} onClick={confirmPacking}>
                  Confirm packing
                </Button>
              </div>
            </div>
          </CatalogDialog>

          <section className="surface order-panel">
            <h2>Purchased items</h2>
            {data.items.length ? (
              <ul className="order-items">
                {data.items.map((item) => (
                  <li key={item.id} className="order-item">
                    <OrderItemImage url={item.imageUrl} name={item.name} />
                    <div className="order-item-copy">
                      <h3>{item.name}</h3>
                      <p>
                        {item.variantName ?? 'Variant name unavailable'} · SKU{' '}
                        {item.sku}
                      </p>
                      <p>
                        Quantity {item.quantity} · Unit price{' '}
                        {orderMoney(item.unitPriceMinor)}
                      </p>
                    </div>
                    <strong>{orderMoney(item.lineTotalMinor)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Purchased item snapshots are unavailable for this order.</p>
            )}
          </section>

          <div className="order-detail-grid">
            <section className="surface order-panel">
              <h2>Order pricing</h2>
              <dl className="order-price-list">
                <div>
                  <dt>Selling subtotal</dt>
                  <dd>{orderMoney(order.subtotalMinor)}</dd>
                </div>
                <div>
                  <dt>Catalog MRP savings</dt>
                  <dd>{orderMoney(order.discountMinor)}</dd>
                </div>
                {order.schemaVersion === 2 && (
                  <>
                    <div>
                      <dt>Promotion discount</dt>
                      <dd>{orderMoney(order.promotionDiscountMinor)}</dd>
                    </div>
                    <div>
                      <dt>Coupon discount</dt>
                      <dd>{orderMoney(order.couponDiscountMinor)}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>Delivery charge</dt>
                  <dd>{orderMoney(order.shippingMinor)}</dd>
                </div>
                <div>
                  <dt>Tax</dt>
                  <dd>{orderMoney(order.taxMinor)}</dd>
                </div>
                <div className="order-price-total">
                  <dt>Original order payable</dt>
                  <dd>{orderMoney(order.totalMinor)}</dd>
                </div>
              </dl>
              <p className="catalog-note">
                Order value is not collected revenue.
              </p>
            </section>
            <section className="surface order-panel">
              <h2>Delivery and payment</h2>
              <dl className="order-facts">
                <div>
                  <dt>Payment method</dt>
                  <dd>
                    {order.paymentMethod === 'COD'
                      ? 'Cash on delivery · collection unverified'
                      : 'Unavailable'}
                  </dd>
                </div>
                <div>
                  <dt>Recipient</dt>
                  <dd>{order.recipient?.name ?? 'Unavailable'}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{order.recipient?.phone ?? 'Unavailable'}</dd>
                </div>
                <div>
                  <dt>Shipping address</dt>
                  <dd className="order-wrap">
                    {order.shippingAddress
                      ? [
                          order.shippingAddress.flatNo,
                          order.shippingAddress.address,
                          order.shippingAddress.placeName,
                          order.shippingAddress.addressType,
                        ]
                          .filter(Boolean)
                          .join(', ')
                      : 'Unavailable'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <section
            className="surface order-panel"
            aria-label="Lifecycle timeline"
          >
            <div className="order-section-heading">
              <h2>Recorded lifecycle events</h2>
              <Button
                variant="ghost"
                disabled={timeline.isFetching}
                onClick={() => void timeline.refetch()}
              >
                Refresh timeline
              </Button>
            </div>
            {timeline.isPending ? (
              <CatalogLoading label="Loading lifecycle events" rows={2} />
            ) : timeline.isError ? (
              <div role="alert">
                <p>Timeline unavailable. {orderReadMessage(timeline.error)}</p>
                <Button
                  variant="secondary"
                  onClick={() => void timeline.refetch()}
                >
                  Try timeline again
                </Button>
              </div>
            ) : uniqueEvents.length ? (
              <>
                <ol className="order-timeline">
                  {uniqueEvents.map((event) => (
                    <li key={event.eventId}>
                      <strong>Packed</strong>
                      <span>Order packed · {orderTime(event.occurredAt)}</span>
                    </li>
                  ))}
                </ol>
                {timeline.hasNextPage &&
                  timeline.data &&
                  timeline.data.pages.length < 5 && (
                    <Button
                      variant="secondary"
                      busy={timeline.isFetchingNextPage}
                      busyLabel="Loading…"
                      onClick={() => void timeline.fetchNextPage()}
                    >
                      Load more events
                    </Button>
                  )}
                {timeline.hasNextPage &&
                  timeline.data &&
                  timeline.data.pages.length >= 5 && (
                    <p className="catalog-note">
                      This view shows at most 125 recorded events.
                    </p>
                  )}
              </>
            ) : (
              <p>
                No recorded lifecycle events yet. Placement is shown above as
                order information.
              </p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
