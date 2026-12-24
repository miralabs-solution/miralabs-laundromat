import { describe, expect, it, vi } from 'vitest';
import { AppError, type TenantContext } from '@laundro/kernel';
import type { AppDomainEvent, EventBusPort } from '../event-bus.port.js';

export function runEventBusPortContractTests(
  suiteName: string,
  createAdapter: () => Promise<EventBusPort> | EventBusPort
) {
  describe(`EventBusPort Contract: ${suiteName}`, () => {
    const tenant: TenantContext = {
      orgId: 'org-001',
      userId: 'user-001',
      role: 'maid',
      branchId: 'branch-001',
    };

    const makeEvent = <T>(eventType: string, payload: T): AppDomainEvent<T> => ({
      eventId: 'evt-001',
      eventType,
      occurredAt: new Date('2026-12-24T00:00:00.000Z'),
      tenant,
      payload,
    });

    it('delivers published domain events to matching subscribers', async () => {
      const bus = await createAdapter();
      const received: AppDomainEvent<{ ticketId: string }>[] = [];

      bus.subscribe<{ ticketId: string }>('ticket.created', async (event) => {
        received.push(event);
      });

      const event = makeEvent('ticket.created', { ticketId: 't-123' });
      await bus.publish(event);

      expect(received).toHaveLength(1);
      expect(received[0]).toEqual(event);
    });

    it('invokes multiple subscribers for the same eventType and isolates other types', async () => {
      const bus = await createAdapter();
      const firstHandler = vi.fn(async () => {});
      const secondHandler = vi.fn(async () => {});
      const unrelatedHandler = vi.fn(async () => {});

      bus.subscribe('ticket.created', firstHandler);
      bus.subscribe('ticket.created', secondHandler);
      bus.subscribe('shift.submitted', unrelatedHandler);

      await bus.publish(makeEvent('ticket.created', { ticketId: 't-456' }));

      expect(firstHandler).toHaveBeenCalledTimes(1);
      expect(secondHandler).toHaveBeenCalledTimes(1);
      expect(unrelatedHandler).not.toHaveBeenCalled();
    });

    it('resolves cleanly when no subscribers are registered for an eventType', async () => {
      const bus = await createAdapter();
      await expect(
        bus.publish(makeEvent('unhandled.event', { ok: true }))
      ).resolves.toBeUndefined();
    });

    it('translates unexpected subscriber errors into AppError(EXTERNAL_PROVIDER_ERROR)', async () => {
      const bus = await createAdapter();
      bus.subscribe('ticket.created', async () => {
        throw new Error('downstream boom');
      });

      await expect(
        bus.publish(makeEvent('ticket.created', { ticketId: 't-999' }))
      ).rejects.toSatisfy((error: unknown) => {
        return error instanceof AppError && error.code === 'EXTERNAL_PROVIDER_ERROR';
      });
    });
  });
}
