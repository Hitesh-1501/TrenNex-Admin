import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { useReviewList } from '../hooks/useReviews';
import { reviewReadMessage } from '../services/reviews.service';
import type { ReviewListRequest } from '../schemas/reviews.schema';

type Filters = Omit<ReviewListRequest, 'cursor'>;
const initial: Filters = { limit: 25 };
export function ReviewsPage() {
  const [draft, setDraft] = useState<Filters>(initial);
  const [filters, setFilters] = useState<Filters>(initial);
  const [page, setPage] = useState(0);
  const { session, query } = useReviewList(filters);
  const pages = query.data?.pages ?? [];
  const selected = pages[page];
  function apply() {
    setFilters({ ...draft });
    setPage(0);
  }
  function refresh() {
    setPage(0);
    void query.refetch();
  }
  return (
    <div className="page-stack catalog-page order-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">OPERATIONS / STAGING</span>
          <h1>Review moderation</h1>
          <p>Moderate verified customer reviews through trusted actions.</p>
        </div>
      </header>
      <section className="surface order-filters">
        <div className="order-filter-fields">
          <label>
            Status
            <select
              className="field"
              value={draft.status ?? ''}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  status:
                    (event.target.value as Filters['status']) || undefined,
                })
              }
            >
              <option value="">All statuses</option>
              {['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN'].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label>
            Product ID
            <input
              className="field"
              value={draft.productId ?? ''}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  productId: event.target.value || undefined,
                })
              }
            />
          </label>
          <label>
            Rating
            <select
              className="field"
              value={draft.rating ?? ''}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  rating: event.target.value
                    ? Number(event.target.value)
                    : undefined,
                })
              }
            >
              <option value="">All ratings</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value} stars
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="catalog-form-actions">
          <Button onClick={apply}>Apply filters</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(initial);
              setFilters(initial);
              setPage(0);
            }}
          >
            Reset
          </Button>
          <Button
            variant="secondary"
            busy={query.isFetching}
            busyLabel="Refreshing…"
            onClick={refresh}
          >
            Refresh
          </Button>
        </div>
      </section>
      {!session ? (
        <section className="surface catalog-state" role="alert">
          Review access is unavailable.
        </section>
      ) : query.isPending ? (
        <CatalogLoading label="Loading reviews" />
      ) : query.isError ? (
        <section className="surface catalog-state" role="alert">
          <h2>Reviews unavailable</h2>
          <p>{reviewReadMessage(query.error)}</p>
          <Button variant="secondary" onClick={refresh}>
            Try again
          </Button>
        </section>
      ) : selected ? (
        <section
          className="surface catalog-surface"
          aria-label="Review results"
        >
          {query.isFetching && <p role="status">Refreshing reviews…</p>}
          {selected.result.reviews.length ? (
            <div className="catalog-table-scroll">
              <table className="catalog-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Rating</th>
                    <th>Review</th>
                    <th>Purchase</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.result.reviews.map((review) => (
                    <tr key={review.reviewId}>
                      <td>{review.productId}</td>
                      <td>{review.rating} / 5</td>
                      <td>
                        <strong>{review.title || 'Customer review'}</strong>
                        <p>{review.preview}</p>
                      </td>
                      <td>
                        {review.verifiedPurchase
                          ? 'Verified purchase'
                          : 'Unavailable'}
                      </td>
                      <td>{review.moderationStatus}</td>
                      <td>{new Date(review.createdAt).toLocaleString()}</td>
                      <td>
                        <Link to={`/reviews/${review.reviewId}`}>
                          View details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No reviews match these filters.</p>
          )}
          <div className="catalog-form-actions">
            <Button
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span>Page {page + 1}</span>
            <Button
              variant="secondary"
              disabled={!query.hasNextPage || query.isFetching}
              onClick={() => {
                if (page < pages.length - 1) setPage(page + 1);
                else
                  void query.fetchNextPage().then((result) => {
                    if (!result.isError) setPage(page + 1);
                  });
              }}
            >
              Next
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
