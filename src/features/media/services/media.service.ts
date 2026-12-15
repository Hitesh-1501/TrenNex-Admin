import type { UploadTask } from 'firebase/storage';
import { callCatalog } from '@/lib/catalog/catalog';
import { getStagingStorage } from '@/lib/firebase/storage';
import {
  archiveMediaSchema,
  beginMediaSchema,
  finalizeMediaSchema,
  mediaDetailSchema,
  mediaListSchema,
  mediaOperationSchema,
  mediaSelectionSchema,
  pendingMediaSchema,
} from '../schemas/media.schema';

export type MediaFilters = {
  status?: 'APPROVED' | 'ARCHIVED' | 'REJECTED';
  contentType?: 'image/jpeg' | 'image/png' | 'image/webp';
  searchPrefix?: string;
  cursor?: string;
  limit?: number;
};
export type BeginMedia = {
  operationId: string;
  contentType: MediaFilters['contentType'];
  byteLength: number;
  sha256: string;
  displayName?: string;
};
export type FinalizeMedia = {
  operationId: string;
  uploadId: string;
  objectGeneration: string;
  altText: string;
};
export const listMedia = (request: MediaFilters, signal?: AbortSignal) =>
  callCatalog('listAdminMedia', request, mediaListSchema, signal);
export const getMedia = (assetId: string, signal?: AbortSignal) =>
  callCatalog('getAdminMedia', { assetId }, mediaDetailSchema, signal);
export const listApprovedMedia = (
  request: Omit<MediaFilters, 'status'>,
  signal?: AbortSignal,
) =>
  callCatalog('listAdminApprovedMedia', request, mediaSelectionSchema, signal);
export const listApprovedBannerMedia = (
  request: Omit<MediaFilters, 'status'>,
  signal?: AbortSignal,
) =>
  callCatalog(
    'listAdminApprovedBannerMedia',
    request,
    mediaSelectionSchema,
    signal,
  );
export const listPendingMedia = (cursor?: string, signal?: AbortSignal) =>
  callCatalog(
    'listAdminPendingMediaUploads',
    { limit: 20, ...(cursor ? { cursor } : {}) },
    pendingMediaSchema,
    signal,
  );
export const beginMedia = (request: BeginMedia) =>
  callCatalog('beginAdminMediaUpload', request, beginMediaSchema);
export const finalizeMedia = (request: FinalizeMedia) =>
  callCatalog(
    'finalizeAdminMediaUpload',
    request,
    finalizeMediaSchema,
    undefined,
    import.meta.env,
    150_000,
  );
export const archiveMedia = (
  assetId: string,
  expectedRevision: number,
  operationId: string,
) =>
  callCatalog(
    'archiveAdminMedia',
    { assetId, expectedRevision, operationId },
    archiveMediaSchema,
  );
export const getMediaOperation = (operationId: string) =>
  callCatalog(
    'getAdminMediaOperationStatus',
    { operationId },
    mediaOperationSchema,
  );

export type Transfer = { task: UploadTask; generation: Promise<string> };
export async function transferMedia(
  file: File,
  ticket: Awaited<ReturnType<typeof beginMedia>>['result'],
  onProgress: (progress: number) => void,
  canStart: () => boolean = () => true,
): Promise<Transfer> {
  const { sdk, storage } = await getStagingStorage();
  if (!canStart())
    throw new Error('Upload stopped because administrator access changed.');
  if (
    !/^admin-media\/pending\/[A-Za-z0-9_-]+\/upl_[a-f0-9]{24}\/original$/.test(
      ticket.storagePath,
    ) ||
    !ticket.storagePath.endsWith(`/${ticket.uploadId}/original`) ||
    ticket.expectedContentType !== file.type ||
    ticket.byteLength !== file.size
  )
    throw new Error('Upload ticket does not match the selected file.');
  const task = sdk.uploadBytesResumable(
    sdk.ref(storage, ticket.storagePath),
    file,
    {
      contentType: ticket.expectedContentType,
      customMetadata: {
        uploadId: ticket.uploadId,
        sha256: ticket.sha256,
        grantVersion: String(ticket.grantVersion),
      },
    },
  );
  const generation = new Promise<string>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        onProgress(
          Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
        );
      },
      reject,
      () => {
        // Quarantine objects are write-only to clients. The completed upload
        // snapshot carries server-returned metadata without a forbidden read.
        const metadata = task.snapshot.metadata;
        if (!metadata.generation || metadata.fullPath !== ticket.storagePath)
          reject(new Error('Uploaded object generation is unavailable.'));
        else resolve(metadata.generation);
      },
    );
  });
  return { task, generation };
}
