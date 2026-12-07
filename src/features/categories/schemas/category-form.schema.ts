import { z } from 'zod';
import {
  descriptionSchema,
  nameSchema,
  sortOrderSchema,
} from '@/lib/catalog/catalog';

export const categoryFormSchema = z.object({
  name: nameSchema,
  description: descriptionSchema,
  sortOrder: sortOrderSchema,
  parentId: z.string(),
  iconSourceCategoryId: z.string(),
  iconMediaAssetId: z.string().optional(),
});
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
