import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '@laundro/kernel';
import {
  assertTenantStorageKey,
  createTenantScopedStorage,
  type StoragePort,
} from '../storage.port.js';

describe('Tenant-scoped StoragePort IDOR protection', () => {
  const makeMockStorage = (): StoragePort => ({
    upload: vi.fn(async ({ path }) => ({ fileKey: path })),
    getSignedUrl: vi.fn(async (bucket, fileKey) => `https://signed.local/${bucket}/${fileKey}`),
    deleteObject: vi.fn(async () => {}),
  });

  it('allows operations when objectKey strictly starts with orgId/', async () => {
    const inner = makeMockStorage();
    const scoped = createTenantScopedStorage(inner, 'org-alpha');
    const key = 'org-alpha/branch-1/ops/2026-12/photo.webp';

    await expect(scoped.getSignedUrl('shop-media', key, 60)).resolves.toContain(key);
    await expect(scoped.deleteObject('shop-media', key)).resolves.toBeUndefined();
  });

  it('blocks cross-tenant getSignedUrl and deleteObject with ForbiddenError', async () => {
    const inner = makeMockStorage();
    const scoped = createTenantScopedStorage(inner, 'org-alpha');
    const otherTenantKey = 'org-beta/branch-9/docs/2026-12/lease.pdf';

    await expect(
      scoped.getSignedUrl('shop-media', otherTenantKey, 60)
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      scoped.deleteObject('shop-media', otherTenantKey)
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(inner.getSignedUrl).not.toHaveBeenCalled();
    expect(inner.deleteObject).not.toHaveBeenCalled();
  });

  it('blocks path traversal and prefix spoofing attempts', () => {
    expect(() =>
      assertTenantStorageKey('org-1', 'org-1/../org-2/docs/2026-12/secret.pdf')
    ).toThrow(ForbiddenError);
    expect(() =>
      assertTenantStorageKey('org-1', 'org-10/branch-1/ops/2026-12/photo.webp')
    ).toThrow(ForbiddenError);
  });
});
