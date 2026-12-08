import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { inventoryMessage } from '../utils/message';
import { useMovements } from '../hooks/useInventory';

export function MovementHistory({ variantId }: { variantId: string }) {
  const query = useMovements(variantId);
  const items = query.data?.pages.flatMap((page) => page.result.items) ?? [];
  return (
    <section
      className="inventory-movements"
      aria-label="Stock movement history"
    >
      <h3>Stock movements</h3>
      {query.isPending && (
        <CatalogLoading label="Loading stock movements" rows={2} />
      )}
      {query.isError && (
        <p role="alert" className="catalog-error">
          {inventoryMessage(query.error)}{' '}
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {query.data && items.length === 0 && !query.hasNextPage && (
        <p>No stock movements recorded.</p>
      )}
      {query.data && items.length === 0 && query.hasNextPage && (
        <p>Continue to check later movement pages.</p>
      )}
      {items.length > 0 && (
        <div className="catalog-table-scroll">
          <table className="catalog-table inventory-movement-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Type</th>
                <th scope="col">Change</th>
                <th scope="col">On hand</th>
                <th scope="col">Reason / reference</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : 'Unknown'}
                  </td>
                  <td>{item.kind}</td>
                  <td
                    className={
                      item.deltaOnHand > 0
                        ? 'inventory-positive'
                        : 'inventory-negative'
                    }
                  >
                    {item.deltaOnHand > 0 ? '+' : ''}
                    {item.deltaOnHand}
                  </td>
                  <td>
                    {item.beforeOnHand} → {item.afterOnHand}
                  </td>
                  <td>
                    {item.reasonCode}
                    {item.note && <> · {item.note}</>}
                    {item.actorUid && (
                      <span className="catalog-id">Actor {item.actorUid}</span>
                    )}
                    {item.checkoutOrderId && (
                      <span className="catalog-id">
                        Order {item.checkoutOrderId}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {query.hasNextPage && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          busyLabel="Loading…"
          onClick={() => void query.fetchNextPage()}
        >
          Load more movements
        </Button>
      )}
    </section>
  );
}
