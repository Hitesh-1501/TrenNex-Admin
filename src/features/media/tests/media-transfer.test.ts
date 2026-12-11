import { beforeEach, describe, expect, it, vi } from 'vitest';
import { transferMedia } from '../services/media.service';

const mocks = vi.hoisted(() => ({
  getStagingStorage: vi.fn(),
  upload: vi.fn(),
  getMetadata: vi.fn(),
  ref: vi.fn(),
}));
vi.mock('@/lib/firebase/storage', () => ({
  getStagingStorage: mocks.getStagingStorage,
}));

const uploadId = `upl_${'a'.repeat(24)}`;
const storagePath = `admin-media/pending/admin/${uploadId}/original`;
const ticket = {
  uploadId,
  storagePath,
  expectedContentType: 'image/jpeg' as const,
  byteLength: 4,
  sha256: 'b'.repeat(64),
  grantVersion: 3,
  expiresAt: '2099-01-01T00:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.ref.mockReturnValue({ fullPath: storagePath });
  mocks.getStagingStorage.mockResolvedValue({
    storage: {},
    sdk: {
      ref: mocks.ref,
      uploadBytesResumable: mocks.upload,
      getMetadata: mocks.getMetadata,
    },
  });
});

describe('ticketed JPEG transfer', () => {
  it('uses ticket metadata and the completed upload snapshot without a forbidden object read', async () => {
    const snapshot = {
      ref: { fullPath: storagePath },
      metadata: { generation: '12345', fullPath: storagePath },
    };
    const task = {
      snapshot,
      on: vi.fn((_event, _progress, _error, success) =>
        queueMicrotask(success),
      ),
    };
    mocks.upload.mockReturnValue(task);
    const transfer = await transferMedia(
      new File(['jpeg'], 'images.jpg', { type: 'image/jpeg' }),
      ticket,
      vi.fn(),
    );
    expect(await transfer.generation).toBe('12345');
    expect(mocks.upload).toHaveBeenCalledWith(
      { fullPath: storagePath },
      expect.any(File),
      {
        contentType: 'image/jpeg',
        customMetadata: {
          uploadId,
          sha256: ticket.sha256,
          grantVersion: '3',
        },
      },
    );
    expect(mocks.getMetadata).not.toHaveBeenCalled();
  });

  it('rejects a mismatched ticket before starting any upload', async () => {
    await expect(
      transferMedia(
        new File(['jpeg'], 'images.jpg', { type: 'image/jpeg' }),
        {
          ...ticket,
          storagePath: 'admin-media/pending/other/object/original',
        },
        vi.fn(),
      ),
    ).rejects.toThrow('does not match');
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
