import { describe, expect, it } from 'vitest';
import {
  initialBrands,
  initialCategories,
  initialProducts,
} from '../CatalogViewContext';

describe('catalog visibility defaults', () => {
  it('starts with active records and preserves explicit access to historical statuses', () => {
    expect(initialCategories.active).toBe('active');
    expect(initialBrands.active).toBe('active');
    expect(initialProducts.status).toBe('ACTIVE');
    expect(['all', 'active', 'inactive']).toContain(initialCategories.active);
    expect(['all', 'DRAFT', 'ACTIVE', 'ARCHIVED']).toContain(
      initialProducts.status,
    );
  });
});
