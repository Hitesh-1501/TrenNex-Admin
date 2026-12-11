import { z } from 'zod';

const id = z.string().regex(/^[A-Za-z0-9_-]{10,128}$/);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const descriptorFields = {
  url: z.url().startsWith('https://').max(2048),
  altText: z.string().max(200),
  sortOrder: z.number().int().min(0),
};
const descriptor = z.strictObject({
  storagePath: z
    .string()
    .regex(/^catalog\/media\/med_[a-f0-9]{24}\/(?:full|thumb)\.webp$/),
  ...descriptorFields,
});
const legacyDescriptor = z
  .strictObject({
    storagePath: z
      .string()
      .regex(
        /^catalog\/(?:categories|products)\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)$/,
      )
      .refine((path) =>
        path.split('/').every((part) => part && part !== '.' && part !== '..'),
      ),
    ...descriptorFields,
  })
  .refine(({ storagePath, url }) => {
    try {
      const parsed = new URL(url);
      return (
        parsed.host === 'firebasestorage.googleapis.com' &&
        /^\/v0\/b\/[a-z0-9.-]+\/o\//.test(parsed.pathname) &&
        parsed.pathname.endsWith(`/o/${encodeURIComponent(storagePath)}`) &&
        parsed.search === '?alt=media' &&
        !parsed.hash
      );
    } catch {
      return false;
    }
  });
const assetFields = {
  id,
  status: z.enum(['APPROVED', 'ARCHIVED']),
  displayName: z.string().min(1).max(120),
  normalizedName: z.string().max(120),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  byteLength: z.number().int().positive(),
  altText: z.string().max(200),
  revision: z.number().int().positive(),
  createdAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime().nullable(),
};
const uploadedAsset = z.strictObject({
  ...assetFields,
  origin: z.literal('ADMIN_UPLOAD'),
  full: descriptor,
  thumbnail: descriptor,
});
const legacyAsset = z.strictObject({
  ...assetFields,
  origin: z.literal('LEGACY_APPROVED'),
  full: legacyDescriptor,
  thumbnail: legacyDescriptor,
});
const asset = z.discriminatedUnion('origin', [uploadedAsset, legacyAsset]);
const selectionFields = {
  id,
  displayName: z.string().min(1).max(120),
  altText: z.string().max(200),
};
const selection = z.union([
  z.strictObject({
    ...selectionFields,
    full: descriptor,
    thumbnail: descriptor,
  }),
  z.strictObject({
    ...selectionFields,
    full: legacyDescriptor,
    thumbnail: legacyDescriptor,
  }),
]);
const envelope = <T extends z.ZodType>(result: T) =>
  z.strictObject({ schemaVersion: z.literal(1), result });
export const mediaListSchema = envelope(
  z.strictObject({
    items: z.array(asset).max(25),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const mediaDetailSchema = envelope(z.strictObject({ asset }));
export const mediaSelectionSchema = envelope(
  z.strictObject({
    items: z.array(selection).max(25),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export const beginMediaSchema = envelope(
  z.strictObject({
    uploadId: id,
    storagePath: z
      .string()
      .regex(
        /^admin-media\/pending\/[A-Za-z0-9_-]+\/upl_[a-f0-9]{24}\/original$/,
      ),
    expiresAt: z.iso.datetime(),
    expectedContentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    byteLength: z
      .number()
      .int()
      .positive()
      .max(10 * 1024 * 1024),
    sha256: hash,
    grantVersion: z.number().int().positive(),
  }),
);
export const finalizeMediaSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('REJECTED') }),
    z.strictObject({
      state: z.literal('COMMITTED'),
      asset: uploadedAsset,
      duplicateAssetId: id.nullable(),
    }),
  ]),
);
export const archiveMediaSchema = mediaDetailSchema;
export const mediaOperationSchema = envelope(
  z.discriminatedUnion('state', [
    z.strictObject({ state: z.literal('UNCONFIRMED') }),
    z.strictObject({
      state: z.enum(['COMMITTED', 'REJECTED']),
      action: z.enum(['BEGIN', 'FINALIZE', 'ARCHIVE']),
      assetId: id.nullable(),
    }),
  ]),
);
export const pendingMediaSchema = envelope(
  z.strictObject({
    items: z
      .array(
        z.strictObject({
          uploadId: id,
          state: z.enum(['ISSUED', 'PROCESSING']),
          storagePath: z.string().max(512),
          expectedContentType: z.enum([
            'image/jpeg',
            'image/png',
            'image/webp',
          ]),
          byteLength: z.number().int().positive(),
          sha256: hash,
          grantVersion: z.number().int().positive(),
          beginOperationId: id,
          displayName: z.string().min(1).max(120),
          objectGeneration: z.string().nullable(),
          finalizeOperationId: id.nullable(),
          finalizeAltText: z.string().max(200).nullable(),
          expiresAt: z.iso.datetime().nullable(),
          createdAt: z.iso.datetime().nullable(),
        }),
      )
      .max(20),
    nextCursor: z.string().min(1).max(2048).optional(),
  }),
);
export type MediaAsset = z.infer<typeof asset>;
export type PendingMediaTicket = z.infer<
  typeof pendingMediaSchema
>['result']['items'][number];
