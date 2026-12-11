import { beforeEach, describe, expect, it } from 'vitest';
import {
  beginMediaSchema,
  finalizeMediaSchema,
  mediaDetailSchema,
  mediaListSchema,
  mediaOperationSchema,
  mediaSelectionSchema,
  pendingMediaSchema,
} from '../schemas/media.schema';
import {
  displayNameFor,
  forgetBegin,
  forgetRecovery,
  readBegins,
  readRecovery,
  rememberBegin,
  rememberRecovery,
  searchPrefix,
  validateMediaFile,
} from '../utils/media-upload';

const owner = 'admin:1:catalog,media';
const hash = 'a'.repeat(64);
const legacyPath = 'catalog/products/prd_example/primary-v2.jpg';
const legacyDescriptor = {
  storagePath: legacyPath,
  url: `https://firebasestorage.googleapis.com/v0/b/trennex-staging-ebbeb.firebasestorage.app/o/${encodeURIComponent(legacyPath)}?alt=media`,
  altText: 'Product image',
  sortOrder: 1,
};
const uploadedDescriptor = {
  storagePath: `catalog/media/med_${'a'.repeat(24)}/full.webp`,
  url: 'https://example.test/upload.webp',
  altText: 'Uploaded image',
  sortOrder: 1,
};
const legacyAsset = {
  id: `leg_${'b'.repeat(24)}`,
  status: 'APPROVED',
  origin: 'LEGACY_APPROVED',
  displayName: 'prd_example',
  normalizedName: 'prd_example',
  contentType: 'image/jpeg',
  width: 1254,
  height: 1254,
  byteLength: 129637,
  altText: 'Product image',
  full: legacyDescriptor,
  thumbnail: legacyDescriptor,
  revision: 1,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};
const uploadedAsset = {
  ...legacyAsset,
  id: `med_${'a'.repeat(24)}`,
  origin: 'ADMIN_UPLOAD',
  contentType: 'image/webp',
  full: uploadedDescriptor,
  thumbnail: {
    ...uploadedDescriptor,
    storagePath: `catalog/media/med_${'a'.repeat(24)}/thumb.webp`,
  },
};

beforeEach(() => sessionStorage.clear());

describe('media upload contracts and recovery', () => {
  it('accepts migrated and uploaded media in bounded list pages and details', () => {
    const page = {
      schemaVersion: 1,
      result: { items: [legacyAsset, uploadedAsset], nextCursor: 'next-page' },
    };
    expect(mediaListSchema.safeParse(page).success).toBe(true);
    expect(
      mediaDetailSchema.safeParse({
        schemaVersion: 1,
        result: { asset: legacyAsset },
      }).success,
    ).toBe(true);
    expect(
      mediaDetailSchema.safeParse({
        schemaVersion: 1,
        result: { asset: uploadedAsset },
      }).success,
    ).toBe(true);
    expect(
      mediaListSchema.safeParse({
        ...page,
        result: { ...page.result, items: Array(26).fill(legacyAsset) },
      }).success,
    ).toBe(false);
  });

  it('accepts migrated assets in the approved picker and retains uploaded finalize rules', () => {
    const select = ({
      id,
      displayName,
      altText,
      full,
      thumbnail,
    }: typeof legacyAsset) => ({ id, displayName, altText, full, thumbnail });
    expect(
      mediaSelectionSchema.safeParse({
        schemaVersion: 1,
        result: { items: [select(legacyAsset), select(uploadedAsset)] },
      }).success,
    ).toBe(true);
    expect(
      finalizeMediaSchema.safeParse({
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          asset: uploadedAsset,
          duplicateAssetId: null,
        },
      }).success,
    ).toBe(true);
    expect(
      finalizeMediaSchema.safeParse({
        schemaVersion: 1,
        result: {
          state: 'COMMITTED',
          asset: legacyAsset,
          duplicateAssetId: null,
        },
      }).success,
    ).toBe(false);
  });

  it('rejects unapproved legacy paths, URL mismatches and unexpected metadata', () => {
    const detail = (asset: unknown) =>
      mediaDetailSchema.safeParse({ schemaVersion: 1, result: { asset } })
        .success;
    expect(
      detail({
        ...legacyAsset,
        full: {
          ...legacyDescriptor,
          storagePath: 'catalog/products/../private.jpg',
        },
      }),
    ).toBe(false);
    expect(
      detail({
        ...legacyAsset,
        full: { ...legacyDescriptor, url: 'https://example.test/private.jpg' },
      }),
    ).toBe(false);
    expect(detail({ ...legacyAsset, origin: 'UNKNOWN' })).toBe(false);
    expect(detail({ ...legacyAsset, ownerUid: 'private' })).toBe(false);
    expect(detail({ ...legacyAsset, width: null })).toBe(false);
    expect(
      mediaSelectionSchema.safeParse({
        schemaVersion: 1,
        result: {
          items: [
            {
              id: legacyAsset.id,
              displayName: legacyAsset.displayName,
              altText: legacyAsset.altText,
              full: { ...legacyDescriptor, storagePath: 'private/object.png' },
              thumbnail: legacyDescriptor,
            },
          ],
        },
      }).success,
    ).toBe(false);
  });

  it('validates file type, size, and safe display name', () => {
    expect(
      validateMediaFile({ name: 'image.png', type: 'image/png', size: 12 }),
    ).toBeNull();
    expect(
      validateMediaFile({ name: 'image.svg', type: 'image/svg+xml', size: 12 }),
    ).toMatch(/JPEG/);
    expect(
      validateMediaFile({
        name: 'image.png',
        type: 'image/png',
        size: 10 * 1024 * 1024 + 1,
      }),
    ).toMatch(/10 MiB/);
    expect(displayNameFor('bad/name\\x.png')).toBe('bad name x');
    expect(searchPrefix('  Copper-Image ')).toBe('copper-image');
    expect(searchPrefix('bad/other')).toBe('');
  });

  it('keeps exact begin and finalize identifiers scoped to the grant owner', () => {
    const begin = {
      operationId: crypto.randomUUID(),
      sha256: hash,
      contentType: 'image/png',
      byteLength: 12,
      displayName: 'Copper',
    };
    rememberBegin(owner, begin);
    expect(readBegins(owner)).toEqual([begin]);
    expect(readBegins('other:1:media')).toEqual([]);
    const marker = {
      uploadId: 'upl_' + 'b'.repeat(24),
      sha256: hash,
      contentType: 'image/png',
      byteLength: 12,
      displayName: 'Copper',
      expiresAt: '2026-12-08T00:00:00.000Z',
      beginOperationId: begin.operationId,
      objectGeneration: '123',
      finalizeOperationId: crypto.randomUUID(),
      altText: 'Copper',
    };
    rememberRecovery(owner, marker);
    expect(readRecovery(owner)).toEqual([marker]);
    forgetBegin(owner, begin.operationId);
    expect(readBegins(owner)).toEqual([]);
    forgetRecovery(owner, marker.uploadId);
    expect(readRecovery(owner)).toEqual([]);
  });

  it('fails closed on malformed browser markers and malformed callable results', () => {
    sessionStorage.setItem(`trennex-media-begin:${owner}`, '{');
    sessionStorage.setItem(
      `trennex-media-recovery:${owner}`,
      '[{"uploadId":"wrong"}]',
    );
    expect(readBegins(owner)).toEqual([]);
    expect(readRecovery(owner)).toEqual([]);
    const valid = {
      schemaVersion: 1,
      result: {
        uploadId: 'upl_' + 'b'.repeat(24),
        storagePath: `admin-media/pending/admin/upl_${'b'.repeat(24)}/original`,
        expiresAt: '2026-12-08T00:00:00.000Z',
        expectedContentType: 'image/png',
        byteLength: 12,
        sha256: hash,
        grantVersion: 1,
      },
    };
    expect(beginMediaSchema.safeParse(valid).success).toBe(true);
    expect(
      beginMediaSchema.safeParse({
        ...valid,
        result: { ...valid.result, storagePath: 'other/path' },
      }).success,
    ).toBe(false);
    expect(
      mediaOperationSchema.safeParse({
        schemaVersion: 1,
        result: { state: 'UNCONFIRMED' },
      }).success,
    ).toBe(true);
    expect(
      mediaOperationSchema.safeParse({
        schemaVersion: 1,
        result: { state: 'COMMITTED' },
      }).success,
    ).toBe(false);
  });

  it('requires the original begin operation and grant version in pending recovery', () => {
    const item = {
      uploadId: 'upl_' + 'b'.repeat(24),
      state: 'ISSUED',
      storagePath: `admin-media/pending/admin/upl_${'b'.repeat(24)}/original`,
      expectedContentType: 'image/png',
      byteLength: 12,
      sha256: hash,
      grantVersion: 1,
      beginOperationId: crypto.randomUUID(),
      displayName: 'Copper',
      objectGeneration: null,
      finalizeOperationId: null,
      finalizeAltText: null,
      expiresAt: '2026-12-08T00:00:00.000Z',
      createdAt: null,
    };
    const response = { schemaVersion: 1, result: { items: [item] } };
    expect(pendingMediaSchema.safeParse(response).success).toBe(true);
    expect(
      pendingMediaSchema.safeParse({
        schemaVersion: 1,
        result: { items: [{ ...item, beginOperationId: undefined }] },
      }).success,
    ).toBe(false);
  });
});
