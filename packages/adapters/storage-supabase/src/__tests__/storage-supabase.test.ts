import { describe, expect, it } from 'vitest';
import { AppError } from '@laundro/kernel';
import { runStoragePortContractTests } from '@laundro/ports/contracts/storage';
import {
  SupabaseStorageAdapter,
  type SupabaseStorageClientLike,
} from '../index.js';

function createMockSupabaseStorageClient(): SupabaseStorageClientLike {
  const objects = new Map<string, Uint8Array>();

  return {
    storage: {
      from(bucket: string) {
        return {
          async upload(path: string, fileBody: Uint8Array) {
            objects.set(`${bucket}:${path}`, fileBody);
            return { data: { path }, error: null };
          },
          async createSignedUrl(path: string, expiresIn: number) {
            if (!objects.has(`${bucket}:${path}`)) {
              return {
                data: null,
                error: { message: 'Object not found', statusCode: '404' },
              };
            }
            return {
              data: {
                signedUrl: `https://mock.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=abc&exp=${expiresIn}`,
              },
              error: null,
            };
          },
          async remove(paths: string[]) {
            for (const p of paths) {
              objects.delete(`${bucket}:${p}`);
            }
            return { data: [], error: null };
          },
        };
      },
    },
  };
}

runStoragePortContractTests(
  'SupabaseStorageAdapter (mock client)',
  () =>
    new SupabaseStorageAdapter({
      supabaseUrl: 'https://mock.supabase.co',
      serviceRoleKey: 'mock-service-role-key',
      client: createMockSupabaseStorageClient(),
    })
);

describe('SupabaseStorageAdapter error translation', () => {
  it('translates unexpected provider errors into AppError(EXTERNAL_PROVIDER_ERROR)', async () => {
    const failingClient: SupabaseStorageClientLike = {
      storage: {
        from() {
          return {
            async upload() {
              return {
                data: null,
                error: { message: 'Upstream S3 outage', statusCode: 503 },
              };
            },
            async createSignedUrl() {
              return {
                data: null,
                error: { message: 'Upstream S3 outage', statusCode: 503 },
              };
            },
            async remove() {
              return {
                data: null,
                error: { message: 'Upstream S3 outage', statusCode: 503 },
              };
            },
          };
        },
      },
    };

    const adapter = new SupabaseStorageAdapter({
      supabaseUrl: 'https://mock.supabase.co',
      serviceRoleKey: 'mock-service-role-key',
      client: failingClient,
    });

    await expect(
      adapter.upload({
        bucket: 'shop-media',
        path: 'org-1/branch-1/ops/2026-12/test.webp',
        buffer: new Uint8Array([1, 2, 3]),
        contentType: 'image/webp',
      })
    ).rejects.toSatisfy((error: unknown) => {
      return error instanceof AppError && error.code === 'EXTERNAL_PROVIDER_ERROR';
    });
  });
});
