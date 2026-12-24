import { and, desc, eq, type SQL } from 'drizzle-orm';
import {
  assets,
  branches,
  createScopedRepo,
  tickets,
  users,
  type DbClient,
} from '@laundro/db';
import { ExternalProviderError, NotFoundError } from '@laundro/kernel';
import type {
  AssetQrLookupResult,
  ListTicketsFilter,
  Ticket,
  TicketRepositoryPort,
  TicketSeverity,
  TicketStatus,
  TicketWithDetails,
} from '../domain/ticket.types.js';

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

export class DrizzleTicketRepository implements TicketRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findAssetByQrToken(
    orgId: string,
    qrToken: string
  ): Promise<AssetQrLookupResult | null> {
    try {
      const [row] = await this.db
        .select({
          assetId: assets.id,
          branchId: assets.branchId,
          branchName: branches.name,
          code: assets.code,
          name: assets.name,
          category: assets.category,
        })
        .from(assets)
        .innerJoin(branches, eq(assets.branchId, branches.id))
        .where(and(eq(assets.orgId, orgId), eq(assets.qrToken, qrToken)))
        .limit(1);

      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up asset by QR token.');
    }
  }

  async findAssetSummaryById(
    orgId: string,
    assetId: string
  ): Promise<AssetQrLookupResult | null> {
    try {
      const [row] = await this.db
        .select({
          assetId: assets.id,
          branchId: assets.branchId,
          branchName: branches.name,
          code: assets.code,
          name: assets.name,
          category: assets.category,
        })
        .from(assets)
        .innerJoin(branches, eq(assets.branchId, branches.id))
        .where(and(eq(assets.orgId, orgId), eq(assets.id, assetId)))
        .limit(1);

      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up asset.');
    }
  }

  async findBranchAlertTarget(
    orgId: string,
    branchId: string
  ): Promise<{ id: string; name: string; telegramChatId: string | null } | null> {
    try {
      const [row] = await this.db
        .select({
          id: branches.id,
          name: branches.name,
          telegramChatId: branches.telegramChatId,
        })
        .from(branches)
        .where(and(eq(branches.orgId, orgId), eq(branches.id, branchId)))
        .limit(1);

      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up branch.');
    }
  }

  async createTicket(
    orgId: string,
    data: {
      branchId: string;
      assetId: string | null;
      reportedBy: string;
      title: string;
      description: string;
      severity: TicketSeverity;
      photoKeys: string[];
    }
  ): Promise<Ticket> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(tickets, {
        branchId: data.branchId,
        assetId: data.assetId,
        reportedBy: data.reportedBy,
        title: data.title,
        description: data.description,
        severity: data.severity,
        photoKeys: data.photoKeys,
      });

      if (!created) {
        throw new ExternalProviderError('Failed to insert ticket record.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create ticket.');
    }
  }

  async markAssetMaintenance(orgId: string, assetId: string): Promise<void> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      await repo.update(
        assets,
        { status: 'maintenance', updatedAt: new Date() },
        eq(assets.id, assetId)
      );
    } catch (error) {
      translatePgError(error, 'Failed to update asset status to maintenance.');
    }
  }

  async listTickets(
    orgId: string,
    filter?: ListTicketsFilter
  ): Promise<TicketWithDetails[]> {
    try {
      const conditions: SQL[] = [eq(tickets.orgId, orgId)];
      if (filter?.status) {
        conditions.push(eq(tickets.status, filter.status));
      }
      if (filter?.branchId) {
        conditions.push(eq(tickets.branchId, filter.branchId));
      }

      const rows = await this.db
        .select({
          id: tickets.id,
          orgId: tickets.orgId,
          branchId: tickets.branchId,
          assetId: tickets.assetId,
          reportedBy: tickets.reportedBy,
          title: tickets.title,
          description: tickets.description,
          severity: tickets.severity,
          status: tickets.status,
          photoKeys: tickets.photoKeys,
          repairCostSatang: tickets.repairCostSatang,
          resolvedAt: tickets.resolvedAt,
          createdAt: tickets.createdAt,
          updatedAt: tickets.updatedAt,
          branchName: branches.name,
          telegramChatId: branches.telegramChatId,
          assetCode: assets.code,
          assetName: assets.name,
          reporterName: users.displayName,
        })
        .from(tickets)
        .innerJoin(branches, eq(tickets.branchId, branches.id))
        .innerJoin(users, eq(tickets.reportedBy, users.id))
        .leftJoin(assets, eq(tickets.assetId, assets.id))
        .where(and(...conditions))
        .orderBy(desc(tickets.createdAt));

      return rows;
    } catch (error) {
      translatePgError(error, 'Failed to list tickets.');
    }
  }

  async findTicketById(
    orgId: string,
    ticketId: string
  ): Promise<TicketWithDetails | null> {
    try {
      const [row] = await this.db
        .select({
          id: tickets.id,
          orgId: tickets.orgId,
          branchId: tickets.branchId,
          assetId: tickets.assetId,
          reportedBy: tickets.reportedBy,
          title: tickets.title,
          description: tickets.description,
          severity: tickets.severity,
          status: tickets.status,
          photoKeys: tickets.photoKeys,
          repairCostSatang: tickets.repairCostSatang,
          resolvedAt: tickets.resolvedAt,
          createdAt: tickets.createdAt,
          updatedAt: tickets.updatedAt,
          branchName: branches.name,
          telegramChatId: branches.telegramChatId,
          assetCode: assets.code,
          assetName: assets.name,
          reporterName: users.displayName,
        })
        .from(tickets)
        .innerJoin(branches, eq(tickets.branchId, branches.id))
        .innerJoin(users, eq(tickets.reportedBy, users.id))
        .leftJoin(assets, eq(tickets.assetId, assets.id))
        .where(and(eq(tickets.orgId, orgId), eq(tickets.id, ticketId)))
        .limit(1);

      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to find ticket.');
    }
  }

  async updateTicket(
    orgId: string,
    ticketId: string,
    data: Partial<{
      status: TicketStatus;
      repairCostSatang: number;
      resolvedAt: Date | null;
    }>
  ): Promise<Ticket | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        tickets,
        {
          ...data,
          updatedAt: new Date(),
        },
        eq(tickets.id, ticketId)
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to update ticket.');
    }
  }
}
