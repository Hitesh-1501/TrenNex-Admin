import { z } from 'zod';
import { idSchema, nameSchema, sortOrderSchema } from '@/lib/catalog/catalog';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) =>
      [...value].every(
        (character) => character.charCodeAt(0) >= 32 || character === '\n',
      ),
    );
export function priceMinor(value: string | undefined): number | null {
  if (!value || !/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [rupees, paise = ''] = value.split('.');
  const amount = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
  return Number.isSafeInteger(amount) &&
    amount >= 1 &&
    amount <= 1_000_000_000_000
    ? amount
    : null;
}
export const productFormSchema = z
  .object({
    name: nameSchema,
    productType: z.enum(['SIMPLE', 'VARIABLE']).optional(),
    simpleSku: z.string().optional(),
    simplePrice: z.string().optional(),
    simpleMrp: z.string().optional(),
    shortDescription: optionalText(350),
    description: optionalText(2000),
    categoryId: z.union([idSchema, z.literal('')]),
    brandId: z.union([idSchema, z.literal('')]),
    tagsText: z.string().max(1000),
    specificationsText: z.string().max(10000),
    shippingInformation: optionalText(500),
    warrantyInformation: optionalText(500),
    returnPolicy: optionalText(500),
    featured: z.boolean(),
    newArrival: z.boolean(),
    sortOrder: sortOrderSchema,
    sourceProductId: z.union([idSchema, z.literal('')]),
    approvedMediaAssetIds: z
      .array(idSchema)
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.productType !== 'SIMPLE') return;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(value.simpleSku ?? ''))
      context.addIssue({
        code: 'custom',
        path: ['simpleSku'],
        message: 'Enter a valid SKU.',
      });
    const price = priceMinor(value.simplePrice);
    const mrp = priceMinor(value.simpleMrp);
    if (price === null)
      context.addIssue({
        code: 'custom',
        path: ['simplePrice'],
        message: 'Enter a valid selling price.',
      });
    if (mrp === null || (price !== null && mrp < price))
      context.addIssue({
        code: 'custom',
        path: ['simpleMrp'],
        message: 'MRP must be at least the selling price.',
      });
  });
export type ProductFormValues = z.infer<typeof productFormSchema>;
