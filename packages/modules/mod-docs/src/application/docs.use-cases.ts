import {
  AppError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import { createTenantScopedStorage, type StoragePort } from '@laundro/ports';
import {
  assertCanManageDocuments,
  buildDocumentStorageKey,
  createDocumentSchema,
  type CreateDocumentInput,
  type DocsRepositoryPort,
  type DocumentRecord,
  type DocumentWithDetails,
  type ListDocumentsFilter,
} from '../domain/docs.types.js';

const MEDIA_BUCKET = 'shop-media';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

export interface DocsUseCasesDeps {
  repo: DocsRepositoryPort;
  storage: StoragePort;
}

export function createDocsUseCases({ repo, storage }: DocsUseCasesDeps) {
  return {
    async listDocuments(
      ctx: TenantContext,
      filter?: ListDocumentsFilter
    ): Promise<Result<DocumentWithDetails[], AppError>> {
      if (ctx.role === 'maid') {
        return err(new ForbiddenError('Maids do not have access to the Document Vault.'));
      }

      try {
        const effectiveFilter: ListDocumentsFilter =
          ctx.role === 'technician'
            ? { ...filter, docType: 'manual' }
            : { ...filter };

        const docs = await repo.listDocuments(ctx.orgId, effectiveFilter);
        return ok(docs);
      } catch (error) {
        return err(toAppError(error, 'Failed to list documents.'));
      }
    },

    async listExpiringDocuments(
      ctx: TenantContext,
      daysAhead = 30
    ): Promise<Result<DocumentWithDetails[], AppError>> {
      try {
        assertCanManageDocuments(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      try {
        const cutoff = new Date(Date.now() + Math.max(1, daysAhead) * 24 * 60 * 60 * 1000);
        const docs = await repo.listExpiringDocuments(ctx.orgId, cutoff);
        return ok(docs);
      } catch (error) {
        return err(toAppError(error, 'Failed to load expiring documents.'));
      }
    },

    async uploadDocumentFile(
      ctx: TenantContext,
      params: { branchId: string; buffer: Uint8Array; contentType: string }
    ): Promise<Result<{ fileKey: string }, AppError>> {
      try {
        assertCanManageDocuments(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!params.branchId.trim()) {
        return err(new ValidationError('branchId is required for document upload.'));
      }
      if (params.buffer.byteLength === 0) {
        return err(new ValidationError('Uploaded file cannot be empty.'));
      }
      if (params.buffer.byteLength > 10 * 1024 * 1024) {
        return err(new ValidationError('Document file size cannot exceed 10MB.'));
      }

      try {
        const path = buildDocumentStorageKey({
          orgId: ctx.orgId,
          branchId: params.branchId,
          contentType: params.contentType,
        });
        const scopedStorage = createTenantScopedStorage(storage, ctx.orgId);
        const uploaded = await scopedStorage.upload({
          bucket: MEDIA_BUCKET,
          path,
          buffer: params.buffer,
          contentType: params.contentType || 'application/octet-stream',
        });
        return ok(uploaded);
      } catch (error) {
        return err(toAppError(error, 'Failed to upload document file.'));
      }
    },

    async createDocument(
      ctx: TenantContext,
      input: CreateDocumentInput
    ): Promise<Result<DocumentRecord, AppError>> {
      try {
        assertCanManageDocuments(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = createDocumentSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid document metadata',
            parsed.error
          )
        );
      }

      try {
        const created = await repo.createDocument(ctx.orgId, {
          branchId: parsed.data.branchId,
          assetId: parsed.data.assetId ?? null,
          docType: parsed.data.docType,
          title: parsed.data.title,
          fileKey: parsed.data.fileKey,
          expiresAt: parsed.data.expiresAt ?? null,
          uploadedBy: ctx.userId,
        });
        return ok(created);
      } catch (error) {
        return err(toAppError(error, 'Failed to save document metadata.'));
      }
    },

    async getDocumentSignedUrl(
      ctx: TenantContext,
      documentId: string,
      expiresInSeconds = 3600
    ): Promise<Result<string, AppError>> {
      if (ctx.role === 'maid') {
        return err(new ForbiddenError('Maids do not have access to the Document Vault.'));
      }

      try {
        const doc = await repo.findDocumentById(ctx.orgId, documentId);
        if (!doc) {
          return err(new NotFoundError('Document not found.'));
        }
        if (ctx.role === 'technician' && doc.docType !== 'manual') {
          return err(new ForbiddenError('Technicians can only view machine manuals.'));
        }

        const scopedStorage = createTenantScopedStorage(storage, ctx.orgId);
        const url = await scopedStorage.getSignedUrl(
          MEDIA_BUCKET,
          doc.fileKey,
          expiresInSeconds
        );
        return ok(url);
      } catch (error) {
        return err(toAppError(error, 'Failed to generate document signed URL.'));
      }
    },

    async deleteDocument(
      ctx: TenantContext,
      documentId: string
    ): Promise<Result<{ deleted: boolean }, AppError>> {
      try {
        assertCanManageDocuments(ctx);
        const removed = await repo.deleteDocument(ctx.orgId, documentId);
        if (!removed) {
          return err(new NotFoundError('Document not found.'));
        }
        const scopedStorage = createTenantScopedStorage(storage, ctx.orgId);
        await scopedStorage.deleteObject(MEDIA_BUCKET, removed.fileKey).catch(() => {});
        return ok({ deleted: true });
      } catch (error) {
        return err(toAppError(error, 'Failed to delete document.'));
      }
    },
  };
}

export type DocsModule = ReturnType<typeof createDocsUseCases>;
