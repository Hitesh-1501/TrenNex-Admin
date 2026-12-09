import type { VariantDetail } from '@/lib/catalog/catalog';
import type { VariantFormValues } from '../schemas/variant-form.schema';
import type { VariantPatch } from '../services/variants.service';

export function rupeesToMinor(value: string): number {
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(value))
    throw new Error(
      'Enter a positive INR amount with at most two decimal places.',
    );
  const [whole, fraction = ''] = value.split('.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (minor < 1n || minor > 1_000_000_000_000n)
    throw new Error('Price must be between ₹0.01 and ₹10,000,000,000.00.');
  return Number(minor);
}
export function minorToRupees(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
}
export function variantAttributes(
  rows: VariantFormValues['attributes'],
): Record<string, string> {
  if (rows.length > 30) throw new Error('Use at most 30 attributes.');
  const result: Record<string, string> = Object.create(null);
  for (const row of rows) {
    const key = row.key.trim();
    const value = row.value.trim();
    if (
      !/^[A-Za-z0-9][A-Za-z0-9 _-]*$/.test(key) ||
      key.length > 40 ||
      !value ||
      value.length > 120 ||
      [...value].some((character) => character.charCodeAt(0) < 32) ||
      ['__proto__', 'constructor', 'prototype'].includes(key.toLowerCase()) ||
      key in Object.prototype ||
      key in result
    )
      throw new Error(
        'Each attribute needs a unique safe name (up to 40 characters) and a value (up to 120).',
      );
    result[key] = value;
  }
  // Validate with a null-prototype map, then give the callable SDK a plain object.
  return { ...result };
}
export function buildVariantPatch(
  values: VariantFormValues,
  record: VariantDetail | null,
): VariantPatch {
  const priceMinor = rupeesToMinor(values.priceRupees);
  const mrpMinor = rupeesToMinor(values.mrpRupees);
  if (mrpMinor < priceMinor)
    throw new Error('MRP must be at least the selling price.');
  const attributes = variantAttributes(values.attributes);
  const patch: VariantPatch = {};
  const set = (key: keyof VariantPatch, value: unknown, previous: unknown) => {
    if (!record || JSON.stringify(value) !== JSON.stringify(previous))
      Object.assign(patch, { [key]: value });
  };
  set('sku', values.sku.toUpperCase(), record?.sku);
  set('name', values.name, record?.name);
  set('attributes', attributes, record?.attributes);
  set('priceMinor', priceMinor, record?.priceMinor);
  set('mrpMinor', mrpMinor, record?.mrpMinor);
  set('sortOrder', values.sortOrder, record?.sortOrder);
  if (values.approvedMediaAssetId)
    patch.approvedMediaAssetId = values.approvedMediaAssetId;
  else if (values.sourceProductId)
    patch.approvedMediaRef = {
      sourceProductId: values.sourceProductId,
      ...(values.sourceVariantId
        ? { sourceVariantId: values.sourceVariantId }
        : {}),
    };
  return patch;
}
