import type { DbClient } from '@laundro/db';
import type { StoragePort } from '@laundro/ports';
import { createDocsUseCases, type DocsModule } from './application/docs.use-cases.js';
import { DrizzleDocsRepository } from './infrastructure/drizzle-docs.repo.js';

export type {
  CreateDocumentInput,
  DocumentRecord,
  DocumentType,
  DocumentWithDetails,
  ListDocumentsFilter,
} from './domain/docs.types.js';
export {
  buildDocumentStorageKey,
  createDocumentSchema,
  documentTypeSchema,
} from './domain/docs.types.js';
export type { DocsModule };

export interface CreateDocsModuleDeps {
  db: DbClient;
  storage: StoragePort;
}

export function createDocsModule({ db, storage }: CreateDocsModuleDeps): DocsModule {
  const repo = new DrizzleDocsRepository(db);
  return createDocsUseCases({ repo, storage });
}
