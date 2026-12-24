import { describe, expect, it, vi } from 'vitest';
import type { TenantContext } from '@laundro/kernel';
import type { AppDomainEvent, EventBusPort } from '@laundro/ports';
import { createTicketUseCases } from '../application/ticket.use-cases.js';
import {
  TICKET_CREATED_EVENT,
  type Ticket,
  type TicketCreatedPayload,
  type TicketRepositoryPort,
} from '../domain/ticket.types.js';

describe('@laundro/mod-asset ticket use-cases', () => {
  const maidCtx: TenantContext = {
    orgId: 'org-1',
    userId: 'maid-1',
    role: 'maid',
    branchId: 'branch-1',
  };

  const ownerCtx: TenantContext = {
    orgId: 'org-1',
    userId: 'owner-1',
    role: 'owner',
  };

  function makeRepo(): TicketRepositoryPort {
    return {
      findAssetByQrToken: vi.fn(async (orgId, token) =>
        orgId === 'org-1' && token === 'qr-washer-01'
          ? {
              assetId: 'asset-1',
              branchId: 'branch-1',
              branchName: 'Sukhumvit 71',
              code: 'W-01',
              name: 'Washer 14kg #1',
              category: 'washer',
            }
          : null
      ),
      findAssetSummaryById: vi.fn(async () => null),
      findBranchAlertTarget: vi.fn(async () => ({
        id: 'branch-1',
        name: 'Sukhumvit 71',
        telegramChatId: '-100999888',
      })),
      createTicket: vi.fn(async (orgId, data) => ({
        id: 'ticket-101',
        orgId,
        branchId: data.branchId,
        assetId: data.assetId,
        reportedBy: data.reportedBy,
        title: data.title,
        description: data.description,
        severity: data.severity,
        status: 'open' as const,
        photoKeys: data.photoKeys,
        repairCostSatang: 0,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      markAssetMaintenance: vi.fn(async () => {}),
      listTickets: vi.fn(async () => []),
      findTicketById: vi.fn(async () => null),
      updateTicket: vi.fn(async (orgId, ticketId, data): Promise<Ticket | null> => ({
        id: ticketId,
        orgId,
        branchId: 'branch-1',
        assetId: 'asset-1',
        reportedBy: 'maid-1',
        title: 'Water leak',
        description: 'Leaking underneath',
        severity: 'high',
        status: data.status ?? 'resolved',
        photoKeys: [],
        repairCostSatang: data.repairCostSatang ?? 0,
        resolvedAt: data.resolvedAt ?? new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    };
  }

  it('resolves asset from qrToken, marks asset maintenance on high severity, and emits ticket.created', async () => {
    const repo = makeRepo();
    const published: AppDomainEvent<TicketCreatedPayload>[] = [];
    const eventBus: EventBusPort = {
      publish: vi.fn(async (event) => {
        published.push(event as AppDomainEvent<TicketCreatedPayload>);
      }),
      subscribe: vi.fn(),
    };

    const useCases = createTicketUseCases({ ticketRepo: repo, eventBus });
    const res = await useCases.createTicket(maidCtx, {
      qrToken: 'qr-washer-01',
      title: 'Water leak',
      description: 'Water pooling under front door',
      severity: 'high',
      photoKeys: ['org-1/branch-1/asset/2026-12/leak.webp'],
    });

    expect(res.isOk()).toBe(true);
    expect(repo.markAssetMaintenance).toHaveBeenCalledWith('org-1', 'asset-1');
    expect(published).toHaveLength(1);
    expect(published[0]?.eventType).toBe(TICKET_CREATED_EVENT);
    expect(published[0]?.payload).toMatchObject({
      ticketId: 'ticket-101',
      branchName: 'Sukhumvit 71',
      telegramChatId: '-100999888',
      assetCode: 'W-01',
      assetName: 'Washer 14kg #1',
      severity: 'high',
    });
  });

  it('resolves ticket with integer repairCostSatang and resolvedAt', async () => {
    const repo = makeRepo();
    const useCases = createTicketUseCases({ ticketRepo: repo });

    const res = await useCases.resolveTicket(ownerCtx, 'ticket-101', {
      repairCostSatang: 125000,
    });

    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value.status).toBe('resolved');
      expect(res.value.repairCostSatang).toBe(125000);
      expect(res.value.resolvedAt).toBeInstanceOf(Date);
    }
  });
});
