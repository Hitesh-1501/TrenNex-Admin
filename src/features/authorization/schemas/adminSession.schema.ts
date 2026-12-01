import { z } from 'zod';
import { PERMISSIONS } from '../utils/permissions';

export const adminSessionSchema = z.strictObject({
  schemaVersion: z.literal(1),
  uid: z.string().min(1).max(128),
  role: z.literal('admin'),
  scopes: z
    .array(z.enum(PERMISSIONS))
    .min(1)
    .max(PERMISSIONS.length)
    .refine((scopes) => new Set(scopes).size === scopes.length),
  grantVersion: z.number().int().safe().min(1),
  verifiedAt: z.number().int().safe().positive(),
});
