import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandListSchema,
  brandMutationSchema,
  categoryListSchema,
  categoryMutationSchema,
  catalogKey,
  CatalogFailure,
} from '@/lib/catalog/catalog';
import {
  listCategories,
  saveCategory,
  setCategoryActive,
} from '@/features/categories/services/categories.service';
import {
  listBrands,
  saveBrand,
  setBrandActive,
} from '@/features/brands/services/brands.service';
import { categoryFormSchema } from '@/features/categories/schemas/category-form.schema';
import { brandFormSchema } from '@/features/brands/schemas/brand-form.schema';

const invoke = vi.fn();
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: vi.fn(async () => ({
    functions: {},
    sdk: {
      httpsCallable:
        (_functions: unknown, name: string) => (request: unknown) =>
          invoke(name, request),
    },
  })),
}));
const category = {
  id: 'tops',
  slug: 'tops',
  name: 'Tops',
  active: false,
  sortOrder: 1,
  revision: 1,
  parentId: null,
  level: 0,
  description: 'Existing category copy',
  icon: {
    storagePath: 'catalog/categories/tops.png',
    url: 'https://example.test/tops.png',
    altText: 'Tops',
  },
};
const brand = {
  id: 'atlas',
  slug: 'atlas',
  name: 'Atlas',
  active: false,
  sortOrder: 1,
  revision: 1,
  description: 'Existing brand copy',
};
const detail = { ...category, path: ['tops'] };
const envelope = (result: object) => ({ schemaVersion: 1, result });

describe('C4.2.1 category and brand contract', () => {
  beforeEach(() => {
    invoke.mockReset();
  });
  it('strictly validates versioned summaries and details', () => {
    expect(
      categoryListSchema.safeParse(envelope({ items: [category] })).success,
    ).toBe(true);
    expect(
      categoryListSchema.safeParse(
        envelope({ items: [{ ...category, privateNote: 'secret' }] }),
      ).success,
    ).toBe(false);
    expect(
      categoryListSchema.safeParse({ schemaVersion: 2, result: { items: [] } })
        .success,
    ).toBe(false);
    expect(
      categoryMutationSchema.safeParse(envelope({ category: detail })).success,
    ).toBe(true);
    expect(
      categoryListSchema.safeParse(
        envelope({ items: [{ ...category, description: '', icon: null }] }),
      ).success,
    ).toBe(true);
    expect(
      categoryListSchema.safeParse(
        envelope({ items: [{ ...category, icon: undefined }] }),
      ).success,
    ).toBe(false);
    expect(
      categoryListSchema.safeParse(
        envelope({
          items: [
            { ...category, icon: { ...category.icon, privateToken: 'secret' } },
          ],
        }),
      ).success,
    ).toBe(false);
    expect(
      brandListSchema.safeParse(envelope({ items: [brand] })).success,
    ).toBe(true);
    expect(
      brandListSchema.safeParse(
        envelope({ items: [{ ...brand, description: '' }] }),
      ).success,
    ).toBe(true);
    expect(
      brandListSchema.safeParse(
        envelope({ items: [{ ...brand, description: undefined }] }),
      ).success,
    ).toBe(false);
    expect(
      brandMutationSchema.safeParse(
        envelope({ brand: { ...brand, description: '' } }),
      ).success,
    ).toBe(true);
    expect(
      brandListSchema.safeParse(
        envelope({ items: [{ ...brand, logo: 'fake' }] }),
      ).success,
    ).toBe(false);
  });
  it('rejects invalid form values and accepts bounded inputs', () => {
    expect(
      categoryFormSchema.safeParse({
        name: ' ',
        description: '',
        sortOrder: 0,
        parentId: '',
        iconSourceCategoryId: '',
      }).success,
    ).toBe(false);
    expect(
      brandFormSchema.safeParse({
        name: 'Atlas',
        description: '',
        sortOrder: -1,
      }).success,
    ).toBe(false);
    expect(
      categoryFormSchema.safeParse({
        name: 'Shirts',
        description: '',
        sortOrder: 0,
        parentId: '',
        iconSourceCategoryId: '',
      }).success,
    ).toBe(true);
  });
  it('uses exact callable names and payloads without client-owned fields', async () => {
    invoke.mockImplementation((name?: string) =>
      Promise.resolve({
        data: name?.startsWith('list')
          ? envelope({ items: [] })
          : name?.includes('Category')
            ? envelope({ category: detail })
            : envelope({ brand: { ...brand, description: '' } }),
      }),
    );
    await listCategories({ parentId: null, active: false, limit: 25 });
    await saveCategory({
      operationId: 'operation-123',
      patch: { name: 'Tops', sortOrder: 1, parentId: null },
    });
    await setCategoryActive({
      categoryId: 'tops',
      expectedRevision: 1,
      operationId: 'operation-124',
      active: true,
    });
    await listBrands({ active: true, limit: 25 });
    await saveBrand({
      operationId: 'operation-125',
      patch: { name: 'Atlas', sortOrder: 1 },
    });
    await setBrandActive({
      brandId: 'atlas',
      expectedRevision: 1,
      operationId: 'operation-126',
      active: true,
    });
    expect(invoke.mock.calls.map((call) => call[0])).toEqual([
      'listAdminCategories',
      'saveAdminCategory',
      'setAdminCategoryActive',
      'listAdminBrands',
      'saveAdminBrand',
      'setAdminBrandActive',
    ]);
    expect(invoke.mock.calls[1][1]).toEqual({
      operationId: 'operation-123',
      patch: { name: 'Tops', sortOrder: 1, parentId: null },
    });
  });
  it('rejects invalid responses and late aborted reads', async () => {
    invoke.mockResolvedValue({
      data: envelope({ items: [{ ...category, fabricated: 1 }] }),
    });
    await expect(listCategories({})).rejects.toMatchObject({
      kind: 'invalid-response',
    });
    const controller = new AbortController();
    controller.abort();
    await expect(listBrands({}, controller.signal)).rejects.toBeInstanceOf(
      CatalogFailure,
    );
  });
  it('distinguishes invalid input from a trusted dependency restriction', async () => {
    invoke.mockRejectedValueOnce({ code: 'functions/invalid-argument' });
    await expect(listCategories({})).rejects.toMatchObject({
      kind: 'validation',
    });
    invoke.mockRejectedValueOnce({ code: 'functions/failed-precondition' });
    await expect(listCategories({})).rejects.toMatchObject({
      kind: 'restricted',
    });
    invoke.mockRejectedValueOnce({
      code: 'functions/failed-precondition',
      details: { reason: 'COUPON_RECOVERY_EXPIRED' },
    });
    await expect(listCategories({})).rejects.toMatchObject({
      kind: 'recovery-expired',
    });
    invoke.mockRejectedValueOnce({
      code: 'functions/failed-precondition',
      details: { reason: 'OTHER_REASON' },
    });
    await expect(listCategories({})).rejects.toMatchObject({
      kind: 'restricted',
    });
  });
  it('discards a response arriving after the protected query was cancelled', async () => {
    let release: ((value: unknown) => void) | undefined;
    invoke.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const controller = new AbortController();
    const pending = listCategories({}, controller.signal);
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce());
    controller.abort();
    release?.({ data: envelope({ items: [category] }) });
    await expect(pending).rejects.toMatchObject({ kind: 'uncertain' });
  });
  it('isolates all session and filter dimensions, including root versus all', () => {
    const session = { uid: 'one', grantVersion: 3, scopes: ['catalog'] };
    expect(
      catalogKey(session, 'staging', 'categories', ['all', 'all', 'first']),
    ).not.toEqual(
      catalogKey(session, 'staging', 'categories', ['all', 'root', 'first']),
    );
    expect(catalogKey(session, 'staging', 'categories', [])).not.toEqual(
      catalogKey({ ...session, uid: 'two' }, 'staging', 'categories', []),
    );
    expect(catalogKey(session, 'staging', 'categories', [])).not.toEqual(
      catalogKey({ ...session, grantVersion: 4 }, 'staging', 'categories', []),
    );
    expect(
      catalogKey(session, 'staging', 'products', ['detail', 'prd_one']),
    ).not.toEqual(
      catalogKey({ ...session, uid: 'other' }, 'staging', 'products', [
        'detail',
        'prd_one',
      ]),
    );
  });
});
