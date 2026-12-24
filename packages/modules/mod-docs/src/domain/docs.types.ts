import { z } from 'zod';
import { ForbiddenError, ValidationError, type TenantContext } from '@laundro/kernel';

export const documentTypeSchema = z.enum([
  'warranty',
  'manual',
  'lease',
  'receipt',
  'utility_bill',
  'other',
]);
export type DocumentType = z.infer<typeof documentTypeSchema>;

const optionalExpirySchema = z
  .union([z.date(), z.string(), z.null(), z.undefined()])
  .transform((val): Date | null | 'INVALID' => {
    if (val === null || val === undefined) return null;
    if (val instanceof Date) return val;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? 'INVALID' : parsed;
  })
  .refine((val): val is Date | null => val !== 'INVALID', {
    message: 'Invalid expiry date',
  });

export const createDocumentSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required'),
  assetId: z.string().uuid().optional().nullable(),
  docType: documentTypeSchema,
  title: z.string().trim().min(2, 'Document title must be at least 2 characters').max(255),
  fileKey: z.string().trim().min(5, 'Uploaded fileKey is required'),
  expiresAt: optionalExpirySchema.optional(),
});

export type CreateDocumentInput = z.input<typeof createDocumentSchema>;

export interface DocumentRecord {
  id: string;
  orgId: string;
  branchId: string;
  assetId: string | null;
  docType: DocumentType;
  title: string;
  fileKey: string;
  expiresAt: Date | null;
  uploadedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentWithDetails extends DocumentRecord {
  branchName: string;
  assetCode: string | null;
  assetName: string | null;
  uploaderName: string;
}

export interface ListDocumentsFilter {
  docType?: DocumentType;
  branchId?: string;
  assetId?: string;
}

export function assertCanManageDocuments(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager') {
    throw new ForbiddenError('Only owners or managers can upload or delete documents.');
  }
}

export function buildDocumentStorageKey(params: {
  orgId: string;
  branchId: string;
  contentType?: string;
  date?: Date;
  uuid?: string;
}): string {
  const orgId = params.orgId.trim();
  const branchId = params.branchId.trim();
  if (!orgId || !branchId) {
    throw new ValidationError('orgId and branchId are required for document keys.');
  }
  const now = params.date ?? new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = params.uuid ?? globalThis.crypto.randomUUID();
  const ext = params.contentType === 'application/pdf' ? 'pdf' : 'webp';
  return `${orgId}/${branchId}/docs/${year}-${month}/${id}.${ext}`;
}

export interface DocsRepositoryPort {
  listDocuments(orgId: string, filter?: ListDocumentsFilter): Promise<DocumentWithDetails[]>;
  listExpiringDocuments(orgId: string, cutoffDate: Date): Promise<DocumentWithDetails[]>;
  findDocumentById(orgId: string, documentId: string): Promise<DocumentWithDetails | null>;
  createDocument(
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
  ): Promise<DocumentRecord>;
  deleteDocument(orgId: string, documentId: string): Promise<DocumentRecord | null>;
}
