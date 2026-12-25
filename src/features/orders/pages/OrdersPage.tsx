import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { STAGING_PROJECT_ID } from '@/config/environment';
import { useOrderList } from '../hooks/useOrders';
import { useOrderListContext } from '../context/order-list-context';
import { useOrderOperations } from '../context/order-operation-context';
import { OrderFailure, orderReadMessage } from '../services/orders.service';
import { orderKey } from '../utils/order-keys';
import {
  emptyOrderFilters,
  orderFilterRequest,
  orderMoney,
  orderStatusLabel,
  orderFilterStatuses,
  orderTime,
  type OrderFilters,
} from '../utils/order-view';

export function OrdersPage() {
  const list = useOrderListContext();
  const operations = useOrderOperations();
  const [draft, setDraft] = useState<OrderFilters>(list.filters);
  const [errors, setErrors] = useState<{ from?: string; through?: string }>({});
  const [notice, setNotice] = useState('');
  const [moving, setMoving] = useState(false);
  const [cursorFailed, setCursorFailed] = useState(false);
  const client = useQueryClient();
  const request = orderFilterRequest(list.filters).request ?? { limit: 25 };
  const { session, query } = useOrderList(request);
  const pages = query.data?.pages ?? [];
  const selected = pages[list.page];

  useEffect(() => {
    if (pages.length && list.page >= pages.length) list.setPage(0);
  }, [list, pages.length]);

  function restart(filters = list.filters) {
    list.setPage(0);
    list.setOffset(0);
    setCursorFailed(false);
    setNotice('Loading the latest first page.');
    if (session)
      void client.resetQueries({
        queryKey: orderKey(
          session,
          STAGING_PROJECT_ID,
          'list',
          orderFilterRequest(filters).request ?? { limit: 25 },
        ),
        exact: true,
      });
  }

  function apply() {
    const checked = orderFilterRequest(draft);
    setErrors(checked.errors);
    if (!checked.request) return;
    list.setFilters({ ...draft });
    restart(draft);
  }

  function reset() {
    setDraft(emptyOrderFilters);
    setErrors({});
    list.setFilters(emptyOrderFilters);
    restart(emptyOrderFilters);
  }

  async function next() {
    if (
      moving ||
      query.isFetching ||
      (list.page >= pages.length - 1 && !query.hasNextPage)
    )
      return;
    if (list.page < pages.length - 1) {
      list.setPage(list.page + 1);
      return;
    }
    setMoving(true);
    const result = await query.fetchNextPage();
    if (!result.isError) {
      if (pages.length >= 5) list.setOffset(list.offset + 1);
      list.setPage(Math.min(list.page + 1, 4));
      setNotice('');
    } else if (
      result.error instanceof OrderFailure &&
      result.error.kind === 'validation'
    ) {
      setCursorFailed(true);
    }
    setMoving(false);
  }

  const cursorError =
    query.error instanceof OrderFailure &&
    query.error.kind === 'validation' &&
    (cursorFailed || list.page > 0 || list.offset > 0);
  return (
    <div className="page-stack catalog-page order-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">OPERATIONS / STAGING</span>
          <h1>Orders</h1>
          <p>Review trusted order snapshots and recorded lifecycle events.</p>
        </div>
        <Button
          variant="secondary"
          busy={query.isFetching}
          busyLabel="Refreshing…"
          onClick={() => restart()}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
      </header>

      <section className="surface order-filters" aria-label="Order filters">
        <div className="order-filter-fields">
          <label>
            Status
            <select
              className="field"
              value={draft.status}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  status: event.target.value as OrderFilters['status'],
                })
              }
            >
              <option value="">All supported statuses</option>
              {orderFilterStatuses.filter(Boolean).map((status) => (
                <option key={status} value={status}>
                  {orderStatusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            From (UTC)
            <input
              className="field"
              type="date"
              value={draft.from}
              aria-invalid={Boolean(errors.from)}
              aria-describedby={errors.from ? 'order-from-error' : undefined}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
            />
            {errors.from && (
              <span id="order-from-error" className="order-field-error">
                {errors.from}
              </span>
            )}
          </label>
          <label>
            Through (UTC)
            <input
              className="field"
              type="date"
              value={draft.through}
              aria-invalid={Boolean(errors.through)}
              aria-describedby={
                errors.through ? 'order-through-error' : undefined
              }
              onChange={(event) =>
                setDraft({ ...draft, through: event.target.value })
              }
            />
            {errors.through && (
              <span id="order-through-error" className="order-field-error">
                {errors.through}
              </span>
            )}
          </label>
        </div>
        <div className="order-filter-actions">
          <Button onClick={apply}>Apply filters</Button>
          <Button variant="secondary" onClick={reset}>
            Reset
          </Button>
        </div>
        <p className="catalog-note">
          UTC start is inclusive; the day after “Through” is exclusive. Up to
          366 calendar days.
        </p>
      </section>

      {!session ? (
        <section className="surface catalog-state" role="alert">
          Order access is unavailable.
        </section>
      ) : query.isPending ? (
        <CatalogLoading label="Loading orders" />
      ) : query.isError ? (
        <section className="surface catalog-state" role="alert">
          <h2>
            {cursorError
              ? 'This page is no longer available'
              : 'Orders unavailable'}
          </h2>
          <p>
            {cursorError
              ? 'The page cursor expired or changed. Restart from the first page.'
              : orderReadMessage(query.error)}
          </p>
          <Button variant="secondary" onClick={() => restart()}>
            Restart from first page
          </Button>
        </section>
      ) : selected ? (
        <section className="surface catalog-surface" aria-label="Order results">
          {query.isFetching && (
            <p className="order-fetch-status" role="status">
              Refreshing orders…
            </p>
          )}
          {selected.result.items.length ? (
            <div className="catalog-table-scroll">
              <table className="catalog-table order-table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Placed</th>
                    <th scope="col">Status</th>
                    <th scope="col">Original order value</th>
                    <th scope="col">Items</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.result.items.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong className="order-wrap">
                          {order.orderNumber}
                        </strong>
                        {operations.entries[order.id]?.phase ===
                          'unconfirmed' && (
                          <span className="order-recovery-hint">
                            Packing outcome needs review
                          </span>
                        )}
                      </td>
                      <td>{orderTime(order.placedAt)}</td>
                      <td>
                        <span
                          className={`status ${order.status === 'CONFIRMED' ? 'status-warning' : 'status-success'}`}
                        >
                          {orderStatusLabel(order.status)}
                        </span>
                      </td>
                      <td>{orderMoney(order.totalMinor)}</td>
                      <td>
                        {order.itemCount === null
                          ? 'Unavailable'
                          : `${order.itemCount} purchased units`}
                      </td>
                      <td>
                        <Link
                          className="button button-secondary"
                          to={`/orders/${encodeURIComponent(order.id)}`}
                        >
                          View details{' '}
                          <span className="sr-only">
                            for {order.orderNumber}
                          </span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="catalog-state">
              <h2>
                {list.filters.status || list.filters.from
                  ? 'No matching orders'
                  : 'No orders yet'}
              </h2>
              <p>
                {list.filters.status || list.filters.from
                  ? 'Try another supported status or UTC date range.'
                  : 'Trusted orders will appear here when available.'}
              </p>
            </div>
          )}
          <div className="order-pagination">
            <p>
              Page {list.offset + list.page + 1}. Results may change as orders
              are updated.
            </p>
            <div>
              {list.offset > 0 && list.page === 0 && (
                <Button variant="ghost" onClick={() => restart()}>
                  First page
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={moving || query.isFetching || list.page === 0}
                onClick={() => list.setPage(list.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={
                  moving ||
                  query.isFetching ||
                  (list.page >= pages.length - 1 && !query.hasNextPage)
                }
                onClick={() => void next()}
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      ) : null}
      {notice && !query.isPending && !query.isError && (
        <p role="status" className="catalog-note">
          {notice}
        </p>
      )}
    </div>
  );
}
