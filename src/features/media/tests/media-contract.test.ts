import { beforeEach, describe, expect, it } from 'vitest';
import {
  beginMediaSchema,
  mediaOperationSchema,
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

beforeEach(() => sessionStorage.clear());

describe('media upload contracts and recovery', () => {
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
