export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function validateMediaFile(
  file: Pick<File, 'type' | 'size' | 'name'>,
): string | null {
  if (!MEDIA_TYPES.includes(file.type as (typeof MEDIA_TYPES)[number]))
    return 'Choose a JPEG, PNG or WebP image.';
  if (file.size < 1 || file.size > MAX_MEDIA_BYTES)
    return 'Images must be nonempty and no larger than 10 MiB.';
  if (!file.name || file.name.length > 255)
    return 'Choose a file with a valid name.';
  return null;
}

export function displayNameFor(fileName: string) {
  return (
    Array.from(fileName.replace(/\.[^.]+$/, ''), (character) =>
      character === '\\' || character === '/' || character.charCodeAt(0) < 32
        ? ' '
        : character,
    )
      .join('')
      .trim()
      .slice(0, 120) || 'Untitled image'
  );
}

export function searchPrefix(value: string) {
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9 -]{0,79}$/.test(normalized) ? normalized : '';
}

export async function fileSha256(file: Blob) {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export type RecoveryMarker = {
  uploadId: string;
  sha256: string;
  contentType: string;
  byteLength: number;
  displayName: string;
  expiresAt: string;
  beginOperationId?: string;
  finalizeOperationId?: string;
  objectGeneration?: string;
  altText?: string;
};
const key = (owner: string) => `trennex-media-recovery:${owner}`;
const beginKey = (owner: string) => `trennex-media-begin:${owner}`;
export type BeginMarker = {
  operationId: string;
  sha256: string;
  contentType: string;
  byteLength: number;
  displayName: string;
};
export function readBegins(owner: string): BeginMarker[] {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(beginKey(owner)) ?? '[]',
    );
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (item): item is BeginMarker =>
          Boolean(item) &&
          typeof item.operationId === 'string' &&
          /^[A-Za-z0-9_-]{10,128}$/.test(item.operationId) &&
          typeof item.sha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(item.sha256) &&
          MEDIA_TYPES.includes(item.contentType) &&
          Number.isSafeInteger(item.byteLength) &&
          item.byteLength > 0 &&
          item.byteLength <= MAX_MEDIA_BYTES &&
          typeof item.displayName === 'string' &&
          item.displayName.length > 0 &&
          item.displayName.length <= 120,
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}
export function rememberBegin(owner: string, marker: BeginMarker) {
  sessionStorage.setItem(
    beginKey(owner),
    JSON.stringify(
      [
        marker,
        ...readBegins(owner).filter(
          (item) => item.operationId !== marker.operationId,
        ),
      ].slice(0, 20),
    ),
  );
}
export function forgetBegin(owner: string, operationId: string) {
  sessionStorage.setItem(
    beginKey(owner),
    JSON.stringify(
      readBegins(owner).filter((item) => item.operationId !== operationId),
    ),
  );
}
export function readRecovery(owner: string): RecoveryMarker[] {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(key(owner)) ?? '[]',
    );
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (item): item is RecoveryMarker =>
          Boolean(item) &&
          typeof item.uploadId === 'string' &&
          /^upl_[a-f0-9]{24}$/.test(item.uploadId) &&
          typeof item.sha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(item.sha256) &&
          typeof item.expiresAt === 'string',
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}
export function rememberRecovery(owner: string, marker: RecoveryMarker) {
  const values = readRecovery(owner).filter(
    (item) => item.uploadId !== marker.uploadId,
  );
  sessionStorage.setItem(
    key(owner),
    JSON.stringify([marker, ...values].slice(0, 20)),
  );
}
export function forgetRecovery(owner: string, uploadId: string) {
  sessionStorage.setItem(
    key(owner),
    JSON.stringify(
      readRecovery(owner).filter((item) => item.uploadId !== uploadId),
    ),
  );
}
