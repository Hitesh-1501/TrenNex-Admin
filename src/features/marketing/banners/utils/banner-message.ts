import { CatalogFailure, catalogMessage } from '@/lib/catalog/catalog';

export function bannerMessage(error: unknown): string {
  if (error instanceof CatalogFailure) {
    if (error.kind === 'duplicate')
      return 'This operation ID has a prior result. Check trusted operation status before making another change.';
    if (error.kind === 'restricted')
      return 'Banner prerequisites are not met. Check approved media, active destination, product stock, schedule and overlapping Home banner slots, including legacy banners.';
    if (error.kind === 'conflict')
      return 'The banner revision changed. Refresh and review the current banner before retrying.';
  }
  return catalogMessage(error);
}
