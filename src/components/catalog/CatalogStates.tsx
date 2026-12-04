import { Button } from '@/components/ui/button';
import { catalogMessage } from '@/lib/catalog/catalog';

export function CatalogErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="surface catalog-state" role="alert">
      <h2>Catalog data unavailable</h2>
      <p>{catalogMessage(error)}</p>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
export function CatalogStatus({ active }: { active: boolean }) {
  return (
    <span
      className={`catalog-status ${active ? 'catalog-status-active' : 'catalog-status-inactive'}`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
