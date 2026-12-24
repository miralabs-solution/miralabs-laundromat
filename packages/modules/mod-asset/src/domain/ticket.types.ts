import { z } from 'zod';
import { ForbiddenError, ValidationError, type TenantContext } from '@laundro/kernel';

export const TICKET_CREATED_EVENT = 'ticket.created' as const;

export const ticketSeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export const ticketStatusSchema = z.enum(['open', 'in_progress', 'resolved', 'closed']);

export type TicketSeverity = z.infer<typeof ticketSeveritySchema>;
export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export const createTicketSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required').optional().nullable(),
  assetId: z.string().uuid('Valid assetId is required').optional().nullable(),
  qrToken: z.string().trim().min(8).optional().nullable(),
  title: z.string().trim().min(2, 'Issue title must be at least 2 characters').max(255),
  description: z.string().trim().min(2, 'Description is required').max(2000),
  severity: ticketSeveritySchema.default('medium'),
  photoKeys: z.array(z.string().trim().min(5)).max(5).default([]),
});

export const updateTicketStatusSchema = z.object({
  status: ticketStatusSchema,
});

export const resolveTicketSchema = z.object({
  repairCostSatang: z
    .number()
    .int('Repair cost must be an integer in satang')
    .min(0, 'Repair cost cannot be negative')
    .default(0),
});

export type CreateTicketInput = z.input<typeof createTicketSchema>;
export type UpdateTicketStatusInput = z.input<typeof updateTicketStatusSchema>;
export type ResolveTicketInput = z.input<typeof resolveTicketSchema>;

export interface Ticket {
  id: string;
  orgId: string;
  branchId: string;
  assetId: string | null;
  reportedBy: string;
  title: string;
  description: string;
  severity: TicketSeverity;
  status: TicketStatus;
  photoKeys: string[];
  repairCostSatang: number;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketWithDetails extends Ticket {
  branchName: string;
  telegramChatId: string | null;
  assetCode: string | null;
  assetName: string | null;
  reporterName: string;
}

export interface TicketCreatedPayload {
  ticketId: string;
  orgId: string;
  branchId: string;
  branchName: string;
  telegramChatId: string | null;
  assetId: string | null;
  assetCode: string | null;
  assetName: string | null;
  title: string;
  description: string;
  severity: TicketSeverity;
  photoKeys: string[];
}

export interface ListTicketsFilter {
  status?: TicketStatus;
  branchId?: string;
}

export interface AssetQrLookupResult {
  assetId: string;
  branchId: string;
  branchName: string;
  code: string;
  name: string;
  category: string;
}

export function assertCanUpdateTicket(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager' && ctx.role !== 'technician') {
    throw new ForbiddenError('Only owners, managers, or technicians can update tickets.');
  }
}

export function buildAssetMediaKey(params: {
  orgId: string;
  branchId: string;
  date?: Date;
  uuid?: string;
}): string {
  const orgId = params.orgId.trim();
  const branchId = params.branchId.trim();
  if (!orgId || !branchId) {
    throw new ValidationError('orgId and branchId are required for asset media keys.');
  }
  const now = params.date ?? new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = params.uuid ?? globalThis.crypto.randomUUID();
  return `${orgId}/${branchId}/asset/${year}-${month}/${id}.webp`;
}

export interface TicketRepositoryPort {
  findAssetByQrToken(orgId: string, qrToken: string): Promise<AssetQrLookupResult | null>;
  findAssetSummaryById(orgId: string, assetId: string): Promise<AssetQrLookupResult | null>;
  findBranchAlertTarget(
    orgId: string,
    branchId: string
  ): Promise<{ id: string; name: string; telegramChatId: string | null } | null>;
  createTicket(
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
  ): Promise<Ticket>;
  markAssetMaintenance(orgId: string, assetId: string): Promise<void>;
  listTickets(orgId: string, filter?: ListTicketsFilter): Promise<TicketWithDetails[]>;
  findTicketById(orgId: string, ticketId: string): Promise<TicketWithDetails | null>;
  updateTicket(
    orgId: string,
    ticketId: string,
    data: Partial<{
      status: TicketStatus;
      repairCostSatang: number;
      resolvedAt: Date | null;
    }>
  ): Promise<Ticket | null>;
}
