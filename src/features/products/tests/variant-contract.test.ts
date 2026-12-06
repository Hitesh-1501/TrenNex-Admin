import { describe, expect, it, vi } from 'vitest';
import {
  callCatalog,
  variantListSchema,
  variantDetailResponseSchema,
  variantMutationSchema,
} from '@/lib/catalog/catalog';
import { archiveProduct, publishProduct } from '../services/products.service';
import {
  getVariant,
  listVariants,
  saveVariant,
  setVariantActive,
} from '../variants/services/variants.service';
import {
  buildVariantPatch,
  minorToRupees,
  rupeesToMinor,
  variantAttributes,
} from '../variants/utils/variant-form';
import { publicationReadiness } from '../lifecycle/utils/readiness';
import type { ProductDetail, VariantDetail } from '@/lib/catalog/catalog';

vi.mock('@/lib/catalog/catalog', async (original) => ({
  ...(await original<typeof import('@/lib/catalog/catalog')>()),
  callCatalog: vi.fn(),
}));
const variant: VariantDetail = {
  id: 'var_abc',
  productId: 'prd_abc',
  sku: 'RED_M',
  name: 'Red Medium',
  attributes: { Color: 'Red', Size: 'M' },
  priceMinor: 12999,
  mrpMinor: 15999,
  active: false,
  sortOrder: 1,
  revision: 2,
  image: {
    storagePath: 'catalog/products/red.png',
    url: 'https://example.test/red.png',
    altText: 'Red product',
    sortOrder: 1,
  },
};
const summary = {
  id: variant.id,
  productId: variant.productId,
  sku: variant.sku,
  name: variant.name,
  attributes: variant.attributes,
  priceMinor: variant.priceMinor,
  mrpMinor: variant.mrpMinor,
  active: variant.active,
  sortOrder: variant.sortOrder,
  revision: variant.revision,
  image: variant.image,
};
const product: ProductDetail = {
  id: 'prd_abc',
  legacyId: 1,
  name: 'Lamp',
  status: 'DRAFT',
  categoryId: 'root',
  brandId: 'brand',
  minPriceMinor: null,
  thumbnail: variant.image,
  updatedAt: null,
  revision: 1,
  slug: 'lamp',
  shortDescription: 'Short',
  description: 'Full',
  tags: [],
  specifications: {},
  shippingInformation: 'Ships',
  warrantyInformation: '',
  returnPolicy: 'Returns',
  images: [],
  featured: false,
  newArrival: false,
  sortOrder: 0,
  maxPriceMinor: null,
  minMrpMinor: null,
  discountPercent: 0,
  availability: 'OUT_OF_STOCK',
  publishedAt: null,
};

describe('C4.5 callable wire contracts', () => {
  it('validates bounded variant summaries with approved media and no inventory quantities', () => {
    expect(
      variantListSchema.parse({
        schemaVersion: 1,
        result: { items: [summary] },
      }).result.items[0].revision,
    ).toBe(2);
    expect(
      variantDetailResponseSchema.parse({
        schemaVersion: 1,
        result: { variant },
      }).result.variant.image?.altText,
    ).toBe('Red product');
    expect(
      variantListSchema.parse({
        schemaVersion: 1,
        result: { items: [summary] },
      }).result.items[0].image?.altText,
    ).toBe('Red product');
    expect(
      variantDetailResponseSchema.safeParse({
        schemaVersion: 1,
        result: { variant: { ...variant, onHand: 10 } },
      }).success,
    ).toBe(false);
    expect(
      variantListSchema.safeParse({
        schemaVersion: 1,
        result: { items: Array(51).fill(summary) },
      }).success,
    ).toBe(false);
  });

  it('requires valid variant and parent revisions on mutations', () => {
    expect(
      variantMutationSchema.parse({
        schemaVersion: 1,
        result: { variant, productRevision: 3 },
      }).result.productRevision,
    ).toBe(3);
    expect(
      variantMutationSchema.safeParse({
        schemaVersion: 1,
        result: { variant, productRevision: 0 },
      }).success,
    ).toBe(false);
    expect(
      variantMutationSchema.safeParse({
        schemaVersion: 1,
        result: { variant: { ...variant, revision: 0 }, productRevision: 3 },
      }).success,
    ).toBe(false);
    expect(
      variantMutationSchema.safeParse({
        schemaVersion: 1,
        result: { variant: { ...variant, mrpMinor: 1 }, productRevision: 3 },
      }).success,
    ).toBe(false);
  });

  it('routes all six actions through the shared validated callable transport', async () => {
    vi.mocked(callCatalog).mockResolvedValue(undefined as never);
    await listVariants({
      productId: 'prd_abc',
      active: true,
      cursor: 'cursor',
      limit: 25,
    });
    await getVariant('prd_abc', 'var_abc');
    await saveVariant({
      productId: 'prd_abc',
      operationId: 'operation-123',
      patch: { sku: 'RED_M' },
    });
    await setVariantActive({
      productId: 'prd_abc',
      variantId: 'var_abc',
      expectedRevision: 2,
      operationId: 'operation-234',
      active: true,
    });
    await publishProduct({
      productId: 'prd_abc',
      expectedRevision: 1,
      operationId: 'operation-345',
    });
    await archiveProduct({
      productId: 'prd_abc',
      expectedRevision: 1,
      operationId: 'operation-456',
    });
    expect(vi.mocked(callCatalog).mock.calls.map((call) => call[0])).toEqual([
      'listAdminVariants',
      'getAdminVariant',
      'saveAdminVariant',
      'setAdminVariantActive',
      'publishAdminProduct',
      'archiveAdminProduct',
    ]);
    expect(vi.mocked(callCatalog).mock.calls[0][1]).toEqual({
      productId: 'prd_abc',
      active: true,
      cursor: 'cursor',
      limit: 25,
    });
  });
});

describe('variant form and publication rules', () => {
  it('converts decimal INR to paise exactly and enforces price bounds', () => {
    expect(rupeesToMinor('129.99')).toBe(12999);
    expect(rupeesToMinor('0.01')).toBe(1);
    expect(minorToRupees(12999)).toBe('129.99');
    for (const value of ['0', '1.001', '-1', '1e3', '10000000000.01'])
      expect(() => rupeesToMinor(value)).toThrow();
  });

  it('rejects duplicate or unsafe attribute names and preserves unchanged edits', () => {
    expect(() =>
      variantAttributes([
        { key: 'Size', value: 'M' },
        { key: 'Size', value: 'L' },
      ]),
    ).toThrow();
    expect(() =>
      variantAttributes([{ key: '__proto__', value: 'bad' }]),
    ).toThrow();
    expect(() =>
      variantAttributes([{ key: 'hasOwnProperty', value: 'bad' }]),
    ).toThrow();
    const values = {
      sku: variant.sku,
      name: variant.name,
      priceRupees: '129.99',
      mrpRupees: '159.99',
      sortOrder: 1,
      attributes: [
        { key: 'Color', value: 'Red' },
        { key: 'Size', value: 'M' },
      ],
      sourceProductId: '',
      sourceVariantId: '',
    };
    expect(buildVariantPatch(values, variant)).toEqual({});
    expect(buildVariantPatch({ ...values, attributes: [] }, variant)).toEqual({
      attributes: {},
    });
    expect(
      buildVariantPatch(
        {
          ...values,
          sourceProductId: 'prd_source',
          sourceVariantId: 'var_source',
        },
        variant,
      ),
    ).toEqual({
      approvedMediaRef: {
        sourceProductId: 'prd_source',
        sourceVariantId: 'var_source',
      },
    });
    expect(() =>
      buildVariantPatch({ ...values, mrpRupees: '100.00' }, variant),
    ).toThrow(/MRP/);
  });

  it('keeps server-only readiness unknown and permits zero-stock publication', () => {
    const ready = publicationReadiness(product);
    expect(ready.locallyReady).toBe(true);
    expect(ready.server).toContain(
      'At least one valid active variant and matching inventory records',
    );
    expect(
      publicationReadiness({ ...product, shortDescription: '' }).locallyReady,
    ).toBe(false);
    expect(
      publicationReadiness({ ...product, availability: 'OUT_OF_STOCK' })
        .locallyReady,
    ).toBe(true);
  });
});
