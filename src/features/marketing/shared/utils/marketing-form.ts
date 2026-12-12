import { z } from 'zod';
import type {
  Campaign,
  Coupon,
  Discount,
  ManagedSection,
  Target,
} from '../schemas/marketing.schema';

export function localDateTime(iso: string | null): string {
  if (!iso) return '';
  const value = new Date(iso);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
export const utcDateTime = (local: string): string | null =>
  local ? new Date(local).toISOString() : null;

export const money = (minor: number) =>
  `₹${(minor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function decimalUnits(
  value: string,
  scale: number,
  maximum: number,
): number | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fractional = ''] = value.split('.');
  const units =
    BigInt(whole) * BigInt(scale) +
    BigInt(fractional.padEnd(2, '0')) * BigInt(scale / 100);
  return units <= BigInt(maximum) ? Number(units) : null;
}
export const percentBps = (value: string) => decimalUnits(value, 100, 10_000);
export const rupeesMinor = (value: string) =>
  decimalUnits(value, 100, 1_000_000_000);
export const minorInput = (value: number | null) =>
  value == null ? '' : (value / 100).toFixed(2);
export const discountInput = (value: Discount) =>
  value.type === 'PERCENT_BPS'
    ? (value.valueMinorOrBps / 100).toFixed(2)
    : minorInput(value.valueMinorOrBps);
export function discountRule(
  type: Discount['type'],
  input: string,
): Discount | null {
  const value = type === 'PERCENT_BPS' ? percentBps(input) : rupeesMinor(input);
  return value && value > 0 ? { type, valueMinorOrBps: value } : null;
}
export function previewDiscount(
  sellingMinor: number,
  rule: Discount,
  maximum: number | null,
): number {
  const discount =
    rule.type === 'PERCENT_BPS'
      ? Math.floor((sellingMinor * rule.valueMinorOrBps) / 10_000)
      : Math.min(sellingMinor, rule.valueMinorOrBps);
  return Math.min(discount, maximum ?? discount, sellingMinor);
}
const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const offerFormSchema = z
  .strictObject({
    label: z.string().trim().min(1).max(120),
    kind: z.enum(['FLASH_SALE', 'SEASONAL', 'STANDARD']),
    targetType: z.enum(['PRODUCT', 'CATEGORY', 'BRAND']),
    targetIds: z
      .array(identifier)
      .min(1)
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length),
    discountType: z.enum(['PERCENT_BPS', 'FIXED_PER_ITEM']),
    discountInput: z.string(),
    minInput: z.string(),
    maxInput: z.string(),
    priority: z.number().int().min(0).max(100),
    globalLimit: z.number().int().min(1).max(1_000_000),
    perUserLimit: z.number().int().min(1).max(1_000),
    startLocal: z.string(),
    endLocal: z.string(),
  })
  .superRefine((value, context) => {
    if (!discountRule(value.discountType, value.discountInput))
      context.addIssue({
        code: 'custom',
        path: ['discountInput'],
        message: 'Enter a positive discount within the supported range.',
      });
    if (rupeesMinor(value.minInput) === null)
      context.addIssue({
        code: 'custom',
        path: ['minInput'],
        message: 'Enter a valid INR amount.',
      });
    if (
      value.maxInput &&
      (!rupeesMinor(value.maxInput) || rupeesMinor(value.maxInput)! <= 0)
    )
      context.addIssue({
        code: 'custom',
        path: ['maxInput'],
        message: 'Enter a positive INR cap.',
      });
    const start = value.startLocal ? Date.parse(value.startLocal) : null;
    const end = value.endLocal ? Date.parse(value.endLocal) : null;
    if (value.kind === 'FLASH_SALE' && start === null)
      context.addIssue({
        code: 'custom',
        path: ['startLocal'],
        message: 'Flash sales require a start time.',
      });
    if (value.kind === 'FLASH_SALE' && end === null)
      context.addIssue({
        code: 'custom',
        path: ['endLocal'],
        message: 'Flash sales require an expiry time.',
      });
    if (start !== null && !Number.isFinite(start))
      context.addIssue({
        code: 'custom',
        path: ['startLocal'],
        message: 'Enter a valid start time.',
      });
    if (
      end !== null &&
      (!Number.isFinite(end) || (start !== null && end <= start))
    )
      context.addIssue({
        code: 'custom',
        path: ['endLocal'],
        message: 'Expiry must be after start.',
      });
  });
export type OfferForm = z.infer<typeof offerFormSchema>;
export function defaultOffer(record: Campaign | Coupon | null): OfferForm {
  return {
    label: record?.label ?? '',
    kind: record && 'kind' in record ? record.kind : 'STANDARD',
    targetType: record?.target.type ?? 'PRODUCT',
    targetIds: record?.target.ids ?? [],
    discountType: record?.discount.type ?? 'PERCENT_BPS',
    discountInput: record ? discountInput(record.discount) : '10.00',
    minInput: minorInput(record?.minEligibleMinor ?? 0),
    maxInput: minorInput(record?.maxDiscountMinor ?? null),
    priority: record && 'priority' in record ? record.priority : 0,
    globalLimit: record && 'globalLimit' in record ? record.globalLimit : 100,
    perUserLimit: record && 'perUserLimit' in record ? record.perUserLimit : 1,
    startLocal: localDateTime(record?.startAt ?? null),
    endLocal: localDateTime(record?.endAt ?? null),
  };
}
export function offerPayload(values: OfferForm) {
  return {
    label: values.label,
    target: { type: values.targetType, ids: values.targetIds } as Target,
    discount: discountRule(values.discountType, values.discountInput)!,
    minEligibleMinor: rupeesMinor(values.minInput)!,
    maxDiscountMinor: values.maxInput ? rupeesMinor(values.maxInput) : null,
    startAt: utcDateTime(values.startLocal),
    endAt: utcDateTime(values.endLocal),
  };
}
export const sectionFormSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(120),
    type: z.enum([
      'FEATURED_PRODUCTS',
      'NEW_ARRIVALS',
      'CURATED_PRODUCTS',
      'FLASH_SALES',
      'PROMOTIONAL_COLLECTION',
    ]),
    sortOrder: z.number().int().min(0).max(999),
    productIds: z
      .array(identifier)
      .max(12)
      .refine((ids) => new Set(ids).size === ids.length),
    campaignId: z.string(),
    startLocal: z.string(),
    endLocal: z.string(),
  })
  .superRefine((value, context) => {
    if (
      value.type === 'FLASH_SALES' &&
      (!value.campaignId || !value.productIds.length)
    )
      context.addIssue({
        code: 'custom',
        path: ['campaignId'],
        message: 'Flash sales require a campaign and products.',
      });
    if (
      !['FLASH_SALES', 'PROMOTIONAL_COLLECTION'].includes(value.type) &&
      value.campaignId
    )
      context.addIssue({
        code: 'custom',
        path: ['campaignId'],
        message: 'This section type cannot use a campaign.',
      });
    if (value.campaignId && !identifier.safeParse(value.campaignId).success)
      context.addIssue({
        code: 'custom',
        path: ['campaignId'],
        message: 'Select a valid campaign.',
      });
    const start = value.startLocal ? Date.parse(value.startLocal) : null;
    const end = value.endLocal ? Date.parse(value.endLocal) : null;
    if (start !== null && !Number.isFinite(start))
      context.addIssue({
        code: 'custom',
        path: ['startLocal'],
        message: 'Enter a valid start time.',
      });
    if (
      end !== null &&
      (!Number.isFinite(end) || (start !== null && end <= start))
    )
      context.addIssue({
        code: 'custom',
        path: ['endLocal'],
        message: 'Expiry must be after start.',
      });
  });
export type SectionForm = z.infer<typeof sectionFormSchema>;
export function defaultSection(record: ManagedSection | null): SectionForm {
  return {
    title: record?.title ?? '',
    type: record?.type ?? 'FEATURED_PRODUCTS',
    sortOrder: record?.sortOrder ?? 0,
    productIds: record?.productIds ?? [],
    campaignId: record?.campaignId ?? '',
    startLocal: localDateTime(record?.startAt ?? null),
    endLocal: localDateTime(record?.endAt ?? null),
  };
}
export function sectionPayload(values: SectionForm) {
  return {
    title: values.title,
    type: values.type,
    sortOrder: values.sortOrder,
    productIds: values.productIds,
    campaignId: values.campaignId || null,
    startAt: utcDateTime(values.startLocal),
    endAt: utcDateTime(values.endLocal),
  };
}
