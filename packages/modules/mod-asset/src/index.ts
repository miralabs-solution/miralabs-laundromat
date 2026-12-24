import type { DbClient } from '@laundro/db';
import type { EventBusPort, StoragePort } from '@laundro/ports';
import { createAssetUseCases } from './application/asset.use-cases.js';
import { createTicketUseCases } from './application/ticket.use-cases.js';
import { DrizzleAssetRepository } from './infrastructure/drizzle-asset.repo.js';
import { DrizzleTicketRepository } from './infrastructure/drizzle-ticket.repo.js';

export type {
  Asset,
  AssetCategory,
  AssetStatus,
  CreateAssetInput,
  ListAssetsFilter,
  UpdateAssetInput,
} from './domain/asset.types.js';
export {
  assetCategorySchema,
  assetStatusSchema,
  createAssetSchema,
  updateAssetSchema,
} from './domain/asset.types.js';

export type {
  AssetQrLookupResult,
  CreateTicketInput,
  ListTicketsFilter,
  ResolveTicketInput,
  Ticket,
  TicketCreatedPayload,
  TicketSeverity,
  TicketStatus,
  TicketWithDetails,
  UpdateTicketStatusInput,
} from './domain/ticket.types.js';
export {
  TICKET_CREATED_EVENT,
  buildAssetMediaKey,
  createTicketSchema,
  resolveTicketSchema,
  ticketSeveritySchema,
  ticketStatusSchema,
  updateTicketStatusSchema,
} from './domain/ticket.types.js';

export interface CreateAssetModuleDeps {
  db: DbClient;
  eventBus?: EventBusPort;
  storage?: StoragePort;
}

export function createAssetModule({ db, eventBus, storage }: CreateAssetModuleDeps) {
  const assetRepo = new DrizzleAssetRepository(db);
  const ticketRepo = new DrizzleTicketRepository(db);
  return {
    ...createAssetUseCases({ repo: assetRepo }),
    ...createTicketUseCases({ ticketRepo, eventBus, storage }),
  };
}

export type AssetModule = ReturnType<typeof createAssetModule>;
