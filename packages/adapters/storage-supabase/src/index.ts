import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  AppError,
  ExternalProviderError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  isAppError,
} from '@laundro/kernel';
import type { StoragePort, StorageUploadParams } from '@laundro/ports';

export const DEFAULT_MEDIA_BUCKET = 'shop-media';

export interface SupabaseStorageBucketClient {
  upload(
    path: string,
    fileBody: Uint8Array,
    options: { contentType: string; upsert: boolean }
  ): Promise<{ data: { path: string } | null; error: { message: string; statusCode?: string | number } | null }>;
  createSignedUrl(
    path: string,
    expiresIn: number
  ): Promise<{ data: { signedUrl: string } | null; error: { message: string; statusCode?: string | number } | null }>;
  remove(
    paths: string[]
  ): Promise<{ data: unknown[] | null; error: { message: string; statusCode?: string | number } | null }>;
}

export interface SupabaseStorageClientLike {
  storage: {
    from(bucket: string): SupabaseStorageBucketClient;
  };
}

export interface SupabaseStorageAdapterConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  defaultBucket?: string;
  client?: SupabaseStorageClientLike;
}

function translateStorageError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }

  const statusCode =
    typeof error === 'object' && error !== null && 'statusCode' in error
      ? Number((error as { statusCode?: unknown }).statusCode)
      : undefined;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message)
        : fallbackMessage;

  if (statusCode === 404 || /not found|object not found|does not exist/i.test(message)) {
    return new NotFoundError(message || 'Storage object not found.', error);
  }
  if (statusCode === 403 || /forbidden|unauthorized|not allowed/i.test(message)) {
    return new ForbiddenError(message || 'Access denied to storage bucket.', error);
  }
  if (statusCode === 400 || statusCode === 422) {
    return new ValidationError(message || 'Invalid storage operation.', error);
  }

  return new ExternalProviderError(fallbackMessage, error, {
    provider: 'supabase-storage',
  });
}

export class SupabaseStorageAdapter implements StoragePort {
  private readonly client: SupabaseStorageClientLike;
  private readonly defaultBucket: string;

  constructor(config: SupabaseStorageAdapterConfig) {
    if (!config.client && (!config.supabaseUrl || !config.serviceRoleKey)) {
      throw new ValidationError(
        'SupabaseStorageAdapter requires supabaseUrl and serviceRoleKey.'
      );
    }

    this.defaultBucket = config.defaultBucket ?? DEFAULT_MEDIA_BUCKET;
    this.client =
      config.client ??
      (createClient(config.supabaseUrl, config.serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }) as unknown as SupabaseClient & SupabaseStorageClientLike);
  }

  async upload(params: StorageUploadParams): Promise<{ fileKey: string }> {
    const bucket = params.bucket || this.defaultBucket;
    if (!params.path.trim()) {
      throw new ValidationError('Storage object path must be non-empty.');
    }

    try {
      const { data, error } = await this.client.storage
        .from(bucket)
        .upload(params.path, params.buffer, {
          contentType: params.contentType,
          upsert: true,
        });

      if (error || !data) {
        throw translateStorageError(
          error ?? new Error('Empty upload response'),
          'Failed to upload object to Supabase Storage.'
        );
      }

      return { fileKey: data.path };
    } catch (error) {
      throw translateStorageError(error, 'Failed to upload object to Supabase Storage.');
    }
  }

  async getSignedUrl(
    bucket: string,
    fileKey: string,
    expiresInSeconds: number
  ): Promise<string> {
    const targetBucket = bucket || this.defaultBucket;
    if (!fileKey.trim()) {
      throw new ValidationError('fileKey must be non-empty.');
    }
    if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) {
      throw new ValidationError('expiresInSeconds must be a positive number.');
    }

    try {
      const { data, error } = await this.client.storage
        .from(targetBucket)
        .createSignedUrl(fileKey, expiresInSeconds);

      if (error || !data?.signedUrl) {
        throw translateStorageError(
          error ?? new NotFoundError('Storage object not found.'),
          'Failed to generate signed URL from Supabase Storage.'
        );
      }

      return data.signedUrl;
    } catch (error) {
      throw translateStorageError(
        error,
        'Failed to generate signed URL from Supabase Storage.'
      );
    }
  }

  async deleteObject(bucket: string, fileKey: string): Promise<void> {
    const targetBucket = bucket || this.defaultBucket;
    if (!fileKey.trim()) {
      throw new ValidationError('fileKey must be non-empty.');
    }

    try {
      const { error } = await this.client.storage.from(targetBucket).remove([fileKey]);
      if (error) {
        throw translateStorageError(error, 'Failed to delete object from Supabase Storage.');
      }
    } catch (error) {
      throw translateStorageError(error, 'Failed to delete object from Supabase Storage.');
    }
  }
}
