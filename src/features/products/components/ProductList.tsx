import { ImageOff } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import type { ProductSummary } from '@/lib/catalog/catalog';
import { productDate, productPrice } from '../utils/product';
import { ProductStatus } from './ProductStatus';

export function ProductList({
  items,
  page,
  nextCursor,
  fetching,
  onPrevious,
  onNext,
  categoryNames,
  brandNames,
}: {
  items: ProductSummary[];
  page: number;
  nextCursor?: string;
  fetching: boolean;
  onPrevious: () => void;
  onNext: () => void;
  categoryNames: ReadonlyMap<string, string>;
  brandNames: ReadonlyMap<string, string>;
}) {
  return (
    <section className="surface catalog-surface" aria-label="Products">
      <div className="catalog-table-scroll">
        <table className="catalog-table product-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Status</th>
              <th scope="col">Category / brand</th>
              <th scope="col">From price</th>
              <th scope="col">Updated</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="product-row-title">
                    {item.thumbnail ? (
                      <img
                        className="product-thumb"
                        src={item.thumbnail.url}
                        alt={item.thumbnail.altText}
                      />
                    ) : (
                      <span className="product-thumb product-thumb-empty">
                        <ImageOff size={20} aria-hidden="true" />
                        <span className="sr-only">No approved thumbnail</span>
                      </span>
                    )}
                    <span>
                      <strong>{item.name}</strong>
                      <small className="catalog-id">
                        #{item.legacyId} · {item.id}
                      </small>
                    </span>
                  </div>
                </td>
                <td>
                  <ProductStatus status={item.status} />
                </td>
                <td>
                  {item.categoryId
                    ? (categoryNames.get(item.categoryId) ?? item.categoryId)
                    : 'Category unassigned'}
                  <br />
                  {item.brandId
                    ? (brandNames.get(item.brandId) ?? item.brandId)
                    : 'Brand unassigned'}
                </td>
                <td>{productPrice(item.minPriceMinor)}</td>
                <td>{productDate(item.updatedAt)}</td>
                <td>
                  <Link
                    className="button button-secondary"
                    to={`/products/${item.id}`}
                  >
                    View details
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length === 0 && (
        <p className="catalog-empty">No products match these filters.</p>
      )}
      <div className="catalog-pager">
        <Button
          variant="secondary"
          busy={fetching && page > 0}
          busyLabel="Loading page…"
          disabled={page === 0 || fetching}
          onClick={onPrevious}
        >
          Previous
        </Button>
        <span>Page {page + 1}</span>
        <Button
          variant="secondary"
          busy={fetching && Boolean(nextCursor)}
          busyLabel="Loading page…"
          disabled={!nextCursor || fetching}
          onClick={onNext}
        >
          Next
        </Button>
      </div>
    </section>
  );
}
