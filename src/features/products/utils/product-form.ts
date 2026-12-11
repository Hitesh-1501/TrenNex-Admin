import type { ProductDetail } from '@/lib/catalog/catalog';
import {
  priceMinor,
  type ProductFormValues,
} from '../schemas/product-form.schema';
import type { ProductPatch } from '../services/products.service';

export function parseTags(value: string): string[] {
  const tags = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (
    tags.length > 20 ||
    tags.some(
      (tag) =>
        tag.length > 40 ||
        [...tag].some((character) => character.charCodeAt(0) < 32),
    ) ||
    new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length
  )
    throw new Error(
      'Use up to 20 unique comma-separated tags, each at most 40 characters.',
    );
  return tags;
}
export function parseSpecifications(value: string): Record<string, string> {
  const lines = value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 30) throw new Error('Use at most 30 specifications.');
  const result: Record<string, string> = Object.create(null);
  for (const line of lines) {
    const separator = line.indexOf(':');
    const key = line.slice(0, separator).trim();
    const item = line.slice(separator + 1).trim();
    if (
      separator < 1 ||
      !/^[A-Za-z0-9][A-Za-z0-9 _-]*$/.test(key) ||
      key.length > 80 ||
      !item ||
      item.length > 250 ||
      [...item].some((character) => character.charCodeAt(0) < 32) ||
      ['__proto__', 'constructor', 'prototype'].includes(key.toLowerCase()) ||
      key in Object.prototype ||
      key in result
    )
      throw new Error(
        'Use one unique “Name: value” per line (up to 80/250 characters).',
      );
    result[key] = item;
  }
  // The callable SDK requires an own hasOwnProperty method when encoding maps.
  // Keep the null-prototype accumulator for validation, then send a plain object.
  return { ...result };
}
export function buildProductPatch(
  values: ProductFormValues,
  record: ProductDetail | null,
): ProductPatch {
  const tags = parseTags(values.tagsText);
  const specifications = parseSpecifications(values.specificationsText);
  const patch: ProductPatch = {};
  if (!record) patch.productType = values.productType ?? 'VARIABLE';
  if (values.productType === 'SIMPLE') {
    const selling = priceMinor(values.simplePrice);
    const mrp = priceMinor(values.simpleMrp);
    if (selling === null || mrp === null || mrp < selling)
      throw new Error('Enter valid simple product prices.');
    const simpleVariant = {
      sku: (values.simpleSku ?? '').toUpperCase(),
      priceMinor: selling,
      mrpMinor: mrp,
    };
    if (
      !record ||
      JSON.stringify(simpleVariant) !==
        JSON.stringify({
          sku: record.simpleVariant?.sku,
          priceMinor: record.simpleVariant?.priceMinor,
          mrpMinor: record.simpleVariant?.mrpMinor,
        })
    )
      patch.simpleVariant = simpleVariant;
  }
  const set = <K extends keyof ProductPatch>(
    key: K,
    value: ProductPatch[K],
    previous: unknown,
  ) => {
    if (!record || JSON.stringify(value) !== JSON.stringify(previous))
      Object.assign(patch, { [key]: value });
  };
  set('name', values.name, record?.name);
  set('shortDescription', values.shortDescription, record?.shortDescription);
  set('description', values.description, record?.description);
  if (values.categoryId)
    set('categoryId', values.categoryId, record?.categoryId);
  if (values.brandId) set('brandId', values.brandId, record?.brandId);
  set('tags', tags, record?.tags);
  set('specifications', specifications, record?.specifications);
  set(
    'shippingInformation',
    values.shippingInformation,
    record?.shippingInformation,
  );
  set(
    'warrantyInformation',
    values.warrantyInformation,
    record?.warrantyInformation,
  );
  set('returnPolicy', values.returnPolicy, record?.returnPolicy);
  set('featured', values.featured, record?.featured);
  set('newArrival', values.newArrival, record?.newArrival);
  set('sortOrder', values.sortOrder, record?.sortOrder);
  if (values.approvedMediaAssetIds?.length)
    patch.approvedMediaAssetIds = values.approvedMediaAssetIds;
  else if (values.sourceProductId)
    patch.approvedMediaRef = { sourceProductId: values.sourceProductId };
  return patch;
}
