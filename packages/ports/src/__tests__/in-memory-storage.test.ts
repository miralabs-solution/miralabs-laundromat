import { NotFoundError } from '@laundro/kernel';
import type { StoragePort, StorageUploadParams } from '../storage.port.js';
import { runStoragePortContractTests } from './storage-port.contract.js';

class InMemoryStorageAdapter implements StoragePort {
  private readonly store = new Map<string, { buffer: Uint8Array; contentType: string }>();

  async upload(params: StorageUploadParams): Promise<{ fileKey: string }> {
    this.store.set(`${params.bucket}:${params.path}`, {
      buffer: params.buffer,
      contentType: params.contentType,
    });
    return { fileKey: params.path };
  }

  async getSignedUrl(
    bucket: string,
    fileKey: string,
    expiresInSeconds: number
  ): Promise<string> {
    if (!this.store.has(`${bucket}:${fileKey}`)) {
      throw new NotFoundError(`Object not found: ${bucket}/${fileKey}`);
    }
    return `https://memory.storage.local/${bucket}/${fileKey}?exp=${expiresInSeconds}`;
  }

  async deleteObject(bucket: string, fileKey: string): Promise<void> {
    this.store.delete(`${bucket}:${fileKey}`);
  }
}

runStoragePortContractTests('InMemoryStorageAdapter', () => new InMemoryStorageAdapter());
