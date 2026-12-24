import { ForbiddenError, ValidationError } from '@laundro/kernel';

export interface StorageUploadParams {
  bucket: string;
  path: string;
  buffer: Uint8Array;
  contentType: string;
}

export interface StoragePort {
  upload(params: StorageUploadParams): Promise<{ fileKey: string }>;
  getSignedUrl(
    bucket: string,
    fileKey: string,
    expiresInSeconds: number
  ): Promise<string>;
  deleteObject(bucket: string, fileKey: string): Promise<void>;
}

/**
 * Enforces that an object key strictly belongs to `${orgId}/` and contains no
 * path traversal segments, preventing cross-tenant IDOR on private media.
 */
export function assertTenantStorageKey(orgId: string, objectKey: string): void {
  const cleanOrgId = orgId.trim();
  if (!cleanOrgId) {
    throw new ValidationError('orgId is required for tenant-scoped storage access.');
  }
  const normalized = objectKey.trim();
  if (
    !normalized ||
    normalized.startsWith('/') ||
    normalized.includes('..') ||
    normalized.includes('\\') ||
    normalized.includes('\0')
  ) {
    throw new ForbiddenError('Invalid storage object key.');
  }
  if (!normalized.startsWith(`${cleanOrgId}/`)) {
    throw new ForbiddenError(
      'Cross-tenant storage access denied: object key does not belong to your organization.'
    );
  }
}

/**
 * Wraps any StoragePort implementation so every upload, getSignedUrl, and
 * deleteObject call strictly enforces `${orgId}/` prefix isolation.
 */
export function createTenantScopedStorage(
  storage: StoragePort,
  orgId: string
): StoragePort {
  return {
    async upload(params: StorageUploadParams) {
      assertTenantStorageKey(orgId, params.path);
      return storage.upload(params);
    },
    async getSignedUrl(bucket: string, fileKey: string, expiresInSeconds: number) {
      assertTenantStorageKey(orgId, fileKey);
      return storage.getSignedUrl(bucket, fileKey, expiresInSeconds);
    },
    async deleteObject(bucket: string, fileKey: string) {
      assertTenantStorageKey(orgId, fileKey);
      return storage.deleteObject(bucket, fileKey);
    },
  };
}
