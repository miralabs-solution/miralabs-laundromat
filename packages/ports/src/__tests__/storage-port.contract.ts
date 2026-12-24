import { describe, expect, it } from 'vitest';
import { AppError } from '@laundro/kernel';
import type { StoragePort } from '../storage.port.js';

export function runStoragePortContractTests(
  suiteName: string,
  createAdapter: () => Promise<StoragePort> | StoragePort
) {
  describe(`StoragePort Contract: ${suiteName}`, () => {
    const bucket = 'shop-media';
    const samplePath = 'org-001/branch-001/ops/2026-12/sample-photo.webp';
    const sampleBuffer = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);

    it('uploads an object and returns a signed URL', async () => {
      const adapter = await createAdapter();
      const uploaded = await adapter.upload({
        bucket,
        path: samplePath,
        buffer: sampleBuffer,
        contentType: 'image/webp',
      });

      expect(uploaded.fileKey).toBe(samplePath);

      const signedUrl = await adapter.getSignedUrl(bucket, uploaded.fileKey, 300);
      expect(typeof signedUrl).toBe('string');
      expect(signedUrl.length).toBeGreaterThan(0);
    });

    it('translates missing object lookups into AppError(NOT_FOUND)', async () => {
      const adapter = await createAdapter();

      await expect(
        adapter.getSignedUrl(bucket, 'org-001/branch-001/ops/2026-12/missing.webp', 60)
      ).rejects.toSatisfy((error: unknown) => {
        return error instanceof AppError && error.code === 'NOT_FOUND';
      });
    });

    it('deletes an uploaded object so subsequent signed URL requests fail with NOT_FOUND', async () => {
      const adapter = await createAdapter();
      const uploaded = await adapter.upload({
        bucket,
        path: samplePath,
        buffer: sampleBuffer,
        contentType: 'image/webp',
      });

      await adapter.deleteObject(bucket, uploaded.fileKey);

      await expect(
        adapter.getSignedUrl(bucket, uploaded.fileKey, 60)
      ).rejects.toSatisfy((error: unknown) => {
        return error instanceof AppError && error.code === 'NOT_FOUND';
      });
    });
  });
}
