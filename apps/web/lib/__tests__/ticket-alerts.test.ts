import { describe, expect, it, vi } from 'vitest';
import { InMemoryEventBus } from '@laundro/adapter-eventbus-memory';
import {
  TICKET_CREATED_EVENT,
  type TicketCreatedPayload,
} from '@laundro/mod-asset';
import type { NotifyPort, StoragePort } from '@laundro/ports';
import { registerTicketCreatedAlertListener } from '../ticket-alerts';

describe('ticket.created alert listener', () => {
  it('generates a signed photo URL via StoragePort and dispatches alert via NotifyPort', async () => {
    const eventBus = new InMemoryEventBus();

    const storage: StoragePort = {
      upload: vi.fn(),
      getSignedUrl: vi.fn(
        async (bucket, fileKey, ttl) =>
          `https://signed.example/${bucket}/${fileKey}?ttl=${ttl}`
      ),
      deleteObject: vi.fn(),
    };

    const notify: NotifyPort = {
      sendAlert: vi.fn(async () => ({ success: true, messageId: 'tg-42' })),
    };

    registerTicketCreatedAlertListener({
      eventBus,
      storage,
      notify,
      appBaseUrl: 'https://ops.miralabs.co',
    });

    await eventBus.publish<TicketCreatedPayload>({
      eventId: 'evt-ticket-1',
      eventType: TICKET_CREATED_EVENT,
      occurredAt: new Date('2026-12-24T10:00:00.000Z'),
      tenant: {
        orgId: 'org-1',
        userId: 'maid-1',
        role: 'maid',
        branchId: 'branch-1',
      },
      payload: {
        ticketId: 'ticket-777',
        orgId: 'org-1',
        branchId: 'branch-1',
        branchName: 'Sukhumvit 71',
        telegramChatId: '-1001234567890',
        assetId: 'asset-1',
        assetCode: 'W-01',
        assetName: 'Washer 14kg #1',
        title: 'Water leak',
        description: 'Water pooling under front door',
        severity: 'critical',
        photoKeys: ['org-1/branch-1/asset/2026-12/leak.webp'],
      },
    });

    expect(storage.getSignedUrl).toHaveBeenCalledWith(
      'shop-media',
      'org-1/branch-1/asset/2026-12/leak.webp',
      3600
    );

    expect(notify.sendAlert).toHaveBeenCalledTimes(1);
    expect(notify.sendAlert).toHaveBeenCalledWith({
      channelTarget: '-1001234567890',
      title: 'Sukhumvit 71: Water leak',
      message: expect.stringContaining('Machine: W-01 — Washer 14kg #1'),
      severity: 'critical',
      imageUrl:
        'https://signed.example/shop-media/org-1/branch-1/asset/2026-12/leak.webp?ttl=3600',
      actionUrl: 'https://ops.miralabs.co/admin/tickets?ticketId=ticket-777',
    });
  });
});
