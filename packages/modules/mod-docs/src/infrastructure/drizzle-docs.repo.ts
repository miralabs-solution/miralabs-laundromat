import { and, asc, desc, eq, isNotNull, lte, type SQL } from 'drizzle-orm';
import {
  assets,
  branches,
  createScopedRepo,
  documents,
  users,
  type DbClient,
} from '@laundro/db';
import { ExternalProviderError, NotFoundError } from '@laundro/kernel';
import type {
  DocsRepositoryPort,
  DocumentRecord,
  DocumentType,
  DocumentWithDetails,
  ListDocumentsFilter,
} from '../domain/docs.types.js';

function translatePgError(error: unknown, fallbackMessage: string): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (code === '23503') {
    throw new NotFoundError('Referenced branch, asset, or user does not exist.', error);
  }

  throw new ExternalProviderError(fallbackMessage, error, { provider: 'postgres' });
}

export class DrizzleDocsRepository implements DocsRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async listDocuments(
    orgId: string,
    filter?: ListDocumentsFilter
  ): Promise<DocumentWithDetails[]> {
    try {
      const conditions: SQL[] = [eq(documents.orgId, orgId)];
      if (filter?.docType) {
        conditions.push(eq(documents.docType, filter.docType));
      }
      if (filter?.branchId) {
        conditions.push(eq(documents.branchId, filter.branchId));
      }
      if (filter?.assetId) {
        conditions.push(eq(documents.assetId, filter.assetId));
      }

      return await this.db
        .select({
          id: documents.id,
          orgId: documents.orgId,
          branchId: documents.branchId,
          assetId: documents.assetId,
          docType: documents.docType,
          title: documents.title,
          fileKey: documents.fileKey,
          expiresAt: documents.expiresAt,
          uploadedBy: documents.uploadedBy,
          createdAt: documents.createdAt,
          updatedAt: documents.updatedAt,
          branchName: branches.name,
          assetCode: assets.code,
          assetName: assets.name,
          uploaderName: users.displayName,
        })
        .from(documents)
        .innerJoin(branches, eq(documents.branchId, branches.id))
        .innerJoin(users, eq(documents.uploadedBy, users.id))
        .leftJoin(assets, eq(documents.assetId, assets.id))
        .where(and(...conditions))
        .orderBy(desc(documents.createdAt));
    } catch (error) {
      translatePgError(error, 'Failed to list documents.');
    }
  }

  async listExpiringDocuments(
    orgId: string,
    cutoffDate: Date
  ): Promise<DocumentWithDetails[]> {
    try {
      return await this.db
        .select({
          id: documents.id,
          orgId: documents.orgId,
          branchId: documents.branchId,
          assetId: documents.assetId,
          docType: documents.docType,
          title: documents.title,
          fileKey: documents.fileKey,
          expiresAt: documents.expiresAt,
          uploadedBy: documents.uploadedBy,
          createdAt: documents.createdAt,
          updatedAt: documents.updatedAt,
          branchName: branches.name,
          assetCode: assets.code,
          assetName: assets.name,
          uploaderName: users.displayName,
        })
        .from(documents)
        .innerJoin(branches, eq(documents.branchId, branches.id))
        .innerJoin(users, eq(documents.uploadedBy, users.id))
        .leftJoin(assets, eq(documents.assetId, assets.id))
        .where(
          and(
            eq(documents.orgId, orgId),
            isNotNull(documents.expiresAt),
            lte(documents.expiresAt, cutoffDate)
          )
        )
        .orderBy(asc(documents.expiresAt));
    } catch (error) {
      translatePgError(error, 'Failed to query expiring documents.');
    }
  }

  async findDocumentById(
    orgId: string,
    documentId: string
  ): Promise<DocumentWithDetails | null> {
    try {
      const [row] = await this.db
        .select({
          id: documents.id,
          orgId: documents.orgId,
          branchId: documents.branchId,
          assetId: documents.assetId,
          docType: documents.docType,
          title: documents.title,
          fileKey: documents.fileKey,
          expiresAt: documents.expiresAt,
          uploadedBy: documents.uploadedBy,
          createdAt: documents.createdAt,
          updatedAt: documents.updatedAt,
          branchName: branches.name,
          assetCode: assets.code,
          assetName: assets.name,
          uploaderName: users.displayName,
        })
        .from(documents)
        .innerJoin(branches, eq(documents.branchId, branches.id))
        .innerJoin(users, eq(documents.uploadedBy, users.id))
        .leftJoin(assets, eq(documents.assetId, assets.id))
        .where(and(eq(documents.orgId, orgId), eq(documents.id, documentId)))
        .limit(1);

      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to find document.');
    }
  }

  async createDocument(
    orgId: string,
    data: {
      branchId: string;
      assetId: string | null;
      docType: DocumentType;
      title: string;
      fileKey: string;
      expiresAt: Date | null;
      uploadedBy: string;
    }
  ): Promise<DocumentRecord> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(documents, data);
      if (!created) {
        throw new ExternalProviderError('Failed to insert document.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create document.');
    }
  }

  async deleteDocument(orgId: string, documentId: string): Promise<DocumentRecord | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [deleted] = await repo.delete(documents, eq(documents.id, documentId));
      return deleted ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to delete document.');
    }
  }
}
