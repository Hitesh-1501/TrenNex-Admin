import { deleteApp, initializeApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { expect, it, vi } from 'vitest';
import { buildVariantPatch } from '../variants/utils/variant-form';
import { buildProductPatch } from '../utils/product-form';

it('encodes a draft with specifications before any network request', async () => {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        data: { patch: { specifications: Record<string, string> } };
      };
      expect(body.data.patch.specifications).toEqual({ Material: 'Copper' });
      return { status: 200, json: async () => ({ data: { accepted: true } }) };
    },
  );
  vi.stubGlobal('fetch', fetchMock);
  const app = initializeApp(
    { apiKey: 'local-test', appId: 'local-test', projectId: 'local-test' },
    'product-encoding-test',
  );
  try {
    const patch = buildProductPatch(
      {
        name: 'Test Draft',
        shortDescription: '',
        description: '',
        categoryId: '',
        brandId: '',
        tagsText: '',
        specificationsText: 'Material: Copper',
        shippingInformation: '',
        warrantyInformation: '',
        returnPolicy: '',
        featured: false,
        newArrival: false,
        sortOrder: 0,
        sourceProductId: '',
      },
      null,
    );
    const response = await httpsCallable(
      getFunctions(app, 'asia-south1'),
      'saveAdminProduct',
    )({ operationId: 'local-operation-001', patch });
    expect(response.data).toEqual({ accepted: true });
    expect(fetchMock).toHaveBeenCalledOnce();
  } finally {
    await deleteApp(app);
    vi.unstubAllGlobals();
  }
});

it('encodes a variant with attributes before any network request', async () => {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        data: { patch: { attributes: Record<string, string> } };
      };
      expect(body.data.patch.attributes).toEqual({ Size: 'Standard' });
      return { status: 200, json: async () => ({ data: { accepted: true } }) };
    },
  );
  vi.stubGlobal('fetch', fetchMock);
  const app = initializeApp(
    { apiKey: 'local-test', appId: 'local-test', projectId: 'local-test' },
    'variant-encoding-test',
  );
  try {
    const patch = buildVariantPatch(
      {
        sku: 'C4-TEST-001',
        name: 'Standard',
        priceRupees: '499',
        mrpRupees: '699',
        sortOrder: 0,
        attributes: [{ key: 'Size', value: 'Standard' }],
        sourceProductId: '',
        sourceVariantId: '',
      },
      null,
    );
    const response = await httpsCallable(
      getFunctions(app, 'asia-south1'),
      'saveAdminVariant',
    )({
      productId: 'prd_5777060077569129a8e2',
      operationId: 'local-variant-001',
      patch,
    });
    expect(response.data).toEqual({ accepted: true });
    expect(fetchMock).toHaveBeenCalledOnce();
  } finally {
    await deleteApp(app);
    vi.unstubAllGlobals();
  }
});
