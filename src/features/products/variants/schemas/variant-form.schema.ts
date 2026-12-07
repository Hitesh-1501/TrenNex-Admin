import { z } from 'zod';
import { idSchema, nameSchema, sortOrderSchema } from '@/lib/catalog/catalog';

export const variantFormSchema = z.object({
  sku: z
    .string()
    .regex(
      /^[A-Za-z0-9_-]{1,64}$/,
      'Use 1–64 letters, digits, underscores or hyphens.',
    ),
  name: nameSchema,
  priceRupees: z.string().min(1),
  mrpRupees: z.string().min(1),
  sortOrder: sortOrderSchema,
  attributes: z.array(z.object({ key: z.string(), value: z.string() })).max(30),
  sourceProductId: z.union([idSchema, z.literal('')]),
  sourceVariantId: z.union([idSchema, z.literal('')]),
  approvedMediaAssetId: z.union([idSchema, z.literal('')]).optional(),
});
export type VariantFormValues = z.infer<typeof variantFormSchema>;
