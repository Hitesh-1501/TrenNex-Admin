import { z } from 'zod';
import {
  descriptionSchema,
  nameSchema,
  sortOrderSchema,
} from '@/lib/catalog/catalog';

export const brandFormSchema = z.object({
  name: nameSchema,
  description: descriptionSchema,
  sortOrder: sortOrderSchema,
  logoMediaAssetId: z.string().optional(),
});
export type BrandFormValues = z.infer<typeof brandFormSchema>;
