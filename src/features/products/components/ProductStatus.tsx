import type { ProductSummary } from '@/lib/catalog/catalog';

export function ProductStatus({
  status,
}: {
  status: ProductSummary['status'];
}) {
  return (
    <span className={`catalog-status product-status-${status.toLowerCase()}`}>
      {status === 'DRAFT'
        ? 'Draft'
        : status === 'ACTIVE'
          ? 'Active'
          : 'Archived'}
    </span>
  );
}
