import { z } from 'zod';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((value) =>
    [...value].every((character) => character.charCodeAt(0) >= 32),
  );
export const descriptionSchema = z.string().max(2000);
export const sortOrderSchema = z.number().int().min(0).max(1_000_000);
export const categoryIconSchema = z.strictObject({
  storagePath: z
    .string()
    .regex(/^catalog\/categories\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)$/i)
    .refine((value) =>
      value.split('/').every((part) => part && part !== '.' && part !== '..'),
    ),
  url: z.url().startsWith('https://'),
  altText: z.string().max(200).optional(),
});
const common = {
  id: idSchema,
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  name: nameSchema,
  active: z.boolean(),
  sortOrder: sortOrderSchema,
  revision: z.number().int().min(1),
};
export const categorySchema = z.strictObject({
  ...common,
  description: descriptionSchema,
  icon: categoryIconSchema.nullable(),
  parentId: idSchema.nullable(),
  level: z.number().int().min(0),
});
export const brandSchema = z.strictObject({
  ...common,
  description: descriptionSchema,
});
export const categoryDetailSchema = categorySchema.extend({
  path: z.array(idSchema).min(1),
});
export const brandDetailSchema = brandSchema;
export const categoryListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(categorySchema).max(50),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const brandListSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({
    items: z.array(brandSchema).max(50),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
});
export const categoryMutationSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ category: categoryDetailSchema }),
});
export const brandMutationSchema = z.strictObject({
  schemaVersion: z.literal(1),
  result: z.strictObject({ brand: brandDetailSchema }),
});
export type Category = z.infer<typeof categorySchema>;
export type Brand = z.infer<typeof brandSchema>;

export type CatalogFailureKind =
  | 'expired'
  | 'denied'
  | 'duplicate'
  | 'conflict'
  | 'restricted'
  | 'invalid-response'
  | 'offline'
  | 'uncertain';
export class CatalogFailure extends Error {
  constructor(public readonly kind: CatalogFailureKind) {
    super(kind);
  }
}
export function catalogMessage(error: unknown) {
  const kind = error instanceof CatalogFailure ? error.kind : 'uncertain';
  return {
    expired: 'Your session expired. Sign in again.',
    denied: 'Your catalog access is no longer available.',
    duplicate: 'That name or identifier is already reserved.',
    conflict:
      'This record changed. Refresh and review your edits before trying again.',
    restricted:
      'This change is blocked by catalog dependencies or required prerequisites.',
    'invalid-response':
      'The server returned an unexpected response. No change is confirmed.',
    offline: 'You are offline. Reconnect before trying again.',
    uncertain:
      'The result could not be confirmed. Retry the same action to check its outcome.',
  }[kind];
}
function classify(error: unknown): CatalogFailure {
  if (error instanceof CatalogFailure) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'functions/unauthenticated')
    return new CatalogFailure('expired');
  if (code === 'functions/permission-denied')
    return new CatalogFailure('denied');
  if (code === 'functions/already-exists')
    return new CatalogFailure('duplicate');
  if (code === 'functions/aborted') return new CatalogFailure('conflict');
  if (
    code === 'functions/failed-precondition' ||
    code === 'functions/invalid-argument'
  )
    return new CatalogFailure('restricted');
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return new CatalogFailure('offline');
  return new CatalogFailure('uncertain');
}
export async function callCatalog<T>(
  name: string,
  request: object,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  raw: Record<string, unknown> = import.meta.env,
): Promise<T> {
  if (signal?.aborted) throw new CatalogFailure('uncertain');
  let data: unknown;
  try {
    const { functions, sdk } = await getStagingFirebaseFunctions(raw);
    if (signal?.aborted) throw new CatalogFailure('uncertain');
    data = (
      await sdk.httpsCallable<object, unknown>(functions, name, {
        timeout: 60000,
      })(request)
    ).data;
  } catch (error) {
    throw classify(error);
  }
  if (signal?.aborted) throw new CatalogFailure('uncertain');
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new CatalogFailure('invalid-response');
  return parsed.data;
}
export function catalogKey(
  session: { uid: string; grantVersion: number; scopes: readonly string[] },
  project: string,
  feature: 'categories' | 'brands',
  filters: readonly unknown[],
) {
  return [
    'adminCatalog',
    project,
    session.uid,
    session.grantVersion,
    [...session.scopes].sort().join(','),
    feature,
    ...filters,
  ] as const;
}
export function catalogOwner(session: {
  uid: string;
  grantVersion: number;
  scopes: readonly string[];
}) {
  return `${session.uid}:${session.grantVersion}:${[...session.scopes].sort().join(',')}`;
}
