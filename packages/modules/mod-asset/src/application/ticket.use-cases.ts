import {
  AppError,
  NotFoundError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import type { EventBusPort, StoragePort } from '@laundro/ports';
import {
  TICKET_CREATED_EVENT,
  assertCanUpdateTicket,
  buildAssetMediaKey,
  createTicketSchema,
  resolveTicketSchema,
  updateTicketStatusSchema,
  type AssetQrLookupResult,
  type CreateTicketInput,
  type ListTicketsFilter,
  type ResolveTicketInput,
  type Ticket,
  type TicketCreatedPayload,
  type TicketRepositoryPort,
  type TicketWithDetails,
  type UpdateTicketStatusInput,
} from '../domain/ticket.types.js';

const MEDIA_BUCKET = 'shop-media';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

export interface TicketUseCasesDeps {
  ticketRepo: TicketRepositoryPort;
  eventBus?: EventBusPort;
  storage?: StoragePort;
}

export function createTicketUseCases({ ticketRepo, eventBus, storage }: TicketUseCasesDeps) {
  return {
    async resolveAssetByQrToken(
      ctx: TenantContext,
      qrToken: string
    ): Promise<Result<AssetQrLookupResult, AppError>> {
      if (!qrToken.trim()) {
        return err(new ValidationError('QR token is required.'));
      }
      try {
        const found = await ticketRepo.findAssetByQrToken(ctx.orgId, qrToken.trim());
        if (!found) {
          return err(
            new NotFoundError('Machine QR code was not found in your organization.')
          );
        }
        return ok(found);
      } catch (error) {
        return err(toAppError(error, 'Failed to resolve machine QR token.'));
      }
    },

    async createTicket(
      ctx: TenantContext,
      input: CreateTicketInput
    ): Promise<Result<Ticket, AppError>> {
      const parsed = createTicketSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid ticket input',
            parsed.error
          )
        );
      }

      try {
        let resolvedBranchId = parsed.data.branchId ?? ctx.branchId ?? null;
        let resolvedAssetId: string | null = parsed.data.assetId ?? null;
        let assetCode: string | null = null;
        let assetName: string | null = null;

        if (parsed.data.qrToken) {
          const asset = await ticketRepo.findAssetByQrToken(ctx.orgId, parsed.data.qrToken);
          if (!asset) {
            return err(new NotFoundError('Scanned machine QR code is invalid.'));
          }
          resolvedAssetId = asset.assetId;
          resolvedBranchId = asset.branchId;
          assetCode = asset.code;
          assetName = asset.name;
        } else if (resolvedAssetId) {
          const asset = await ticketRepo.findAssetSummaryById(ctx.orgId, resolvedAssetId);
          if (!asset) {
            return err(new NotFoundError('Selected machine was not found.'));
          }
          resolvedBranchId = asset.branchId;
          assetCode = asset.code;
          assetName = asset.name;
        }

        if (!resolvedBranchId) {
          return err(
            new ValidationError('Branch could not be determined for this issue report.')
          );
        }

        const branch = await ticketRepo.findBranchAlertTarget(ctx.orgId, resolvedBranchId);
        if (!branch) {
          return err(new NotFoundError('Target branch was not found in your organization.'));
        }

        const ticket = await ticketRepo.createTicket(ctx.orgId, {
          branchId: branch.id,
          assetId: resolvedAssetId,
          reportedBy: ctx.userId,
          title: parsed.data.title,
          description: parsed.data.description,
          severity: parsed.data.severity,
          photoKeys: parsed.data.photoKeys,
        });

        // AC 3.2: High or critical asset-linked ticket automatically marks asset as maintenance
        if (
          resolvedAssetId &&
          (parsed.data.severity === 'high' || parsed.data.severity === 'critical')
        ) {
          await ticketRepo.markAssetMaintenance(ctx.orgId, resolvedAssetId);
        }

        if (eventBus) {
          const payload: TicketCreatedPayload = {
            ticketId: ticket.id,
            orgId: ctx.orgId,
            branchId: branch.id,
            branchName: branch.name,
            telegramChatId: branch.telegramChatId,
            assetId: resolvedAssetId,
            assetCode,
            assetName,
            title: ticket.title,
            description: ticket.description,
            severity: ticket.severity,
            photoKeys: ticket.photoKeys,
          };

          await eventBus.publish<TicketCreatedPayload>({
            eventId: globalThis.crypto.randomUUID(),
            eventType: TICKET_CREATED_EVENT,
            occurredAt: new Date(),
            tenant: ctx,
            payload,
          });
        }

        return ok(ticket);
      } catch (error) {
        return err(toAppError(error, 'Failed to create issue ticket.'));
      }
    },

    async listTickets(
      ctx: TenantContext,
      filter?: ListTicketsFilter
    ): Promise<Result<TicketWithDetails[], AppError>> {
      try {
        const rows = await ticketRepo.listTickets(ctx.orgId, filter);
        return ok(rows);
      } catch (error) {
        return err(toAppError(error, 'Failed to list tickets.'));
      }
    },

    async getTicketById(
      ctx: TenantContext,
      ticketId: string
    ): Promise<Result<TicketWithDetails, AppError>> {
      if (!ticketId.trim()) {
        return err(new ValidationError('ticketId is required.'));
      }
      try {
        const row = await ticketRepo.findTicketById(ctx.orgId, ticketId);
        if (!row) {
          return err(new NotFoundError('Ticket not found.'));
        }
        return ok(row);
      } catch (error) {
        return err(toAppError(error, 'Failed to load ticket.'));
      }
    },

    async updateTicketStatus(
      ctx: TenantContext,
      ticketId: string,
      input: UpdateTicketStatusInput
    ): Promise<Result<Ticket, AppError>> {
      try {
        assertCanUpdateTicket(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = updateTicketStatusSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid status',
            parsed.error
          )
        );
      }

      try {
        const updated = await ticketRepo.updateTicket(ctx.orgId, ticketId, {
          status: parsed.data.status,
          ...(parsed.data.status === 'resolved' ? { resolvedAt: new Date() } : {}),
        });
        if (!updated) {
          return err(new NotFoundError('Ticket not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to update ticket status.'));
      }
    },

    async resolveTicket(
      ctx: TenantContext,
      ticketId: string,
      input: ResolveTicketInput
    ): Promise<Result<Ticket, AppError>> {
      try {
        assertCanUpdateTicket(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = resolveTicketSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid repair cost',
            parsed.error
          )
        );
      }

      try {
        const updated = await ticketRepo.updateTicket(ctx.orgId, ticketId, {
          status: 'resolved',
          repairCostSatang: parsed.data.repairCostSatang,
          resolvedAt: new Date(),
        });
        if (!updated) {
          return err(new NotFoundError('Ticket not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to resolve ticket.'));
      }
    },

    async uploadTicketPhoto(
      ctx: TenantContext,
      params: { branchId: string; buffer: Uint8Array; contentType?: string }
    ): Promise<Result<{ fileKey: string }, AppError>> {
      if (!storage) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'StoragePort is not configured.'));
      }
      if (!params.branchId.trim()) {
        return err(new ValidationError('branchId is required for ticket photo upload.'));
      }
      if (params.buffer.byteLength === 0 || params.buffer.byteLength > 350 * 1024) {
        return err(
          new ValidationError('Compressed image must be non-empty and under 300KB.')
        );
      }

      try {
        const path = buildAssetMediaKey({
          orgId: ctx.orgId,
          branchId: params.branchId,
        });
        const uploaded = await storage.upload({
          bucket: MEDIA_BUCKET,
          path,
          buffer: params.buffer,
          contentType: params.contentType || 'image/webp',
        });
        return ok(uploaded);
      } catch (error) {
        return err(toAppError(error, 'Failed to upload ticket photo.'));
      }
    },
  };
}
