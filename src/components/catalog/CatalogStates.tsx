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

export function CatalogLoading({
  label,
  rows = 4,
  detail = false,
}: {
  label: string;
  rows?: number;
  detail?: boolean;
}) {
  return (
    <div
      className={`surface catalog-loading ${detail ? 'catalog-loading-detail' : ''}`}
      role="status"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div className="catalog-loading-row" aria-hidden="true" key={index}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
