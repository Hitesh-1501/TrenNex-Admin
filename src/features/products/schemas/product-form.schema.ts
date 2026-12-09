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
export const productFormSchema = z.object({
  name: nameSchema,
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
});
export type ProductFormValues = z.infer<typeof productFormSchema>;
