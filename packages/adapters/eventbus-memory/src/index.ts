import {
  ExternalProviderError,
  ValidationError,
  isAppError,
} from '@laundro/kernel';
import type {
  AppDomainEvent,
  DomainEventHandler,
  EventBusPort,
} from '@laundro/ports';

export class InMemoryEventBus implements EventBusPort {
  private readonly handlers = new Map<string, Set<DomainEventHandler<unknown>>>();

  subscribe<T>(eventType: string, handler: DomainEventHandler<T>): void {
    if (!eventType.trim()) {
      throw new ValidationError('Event type must be a non-empty string.');
    }
    const existing = this.handlers.get(eventType) ?? new Set<DomainEventHandler<unknown>>();
    existing.add(handler as DomainEventHandler<unknown>);
    this.handlers.set(eventType, existing);
  }

  async publish<T>(event: AppDomainEvent<T>): Promise<void> {
    if (!event.eventType.trim()) {
      throw new ValidationError('Domain event must specify a non-empty eventType.');
    }

    const listeners = this.handlers.get(event.eventType);
    if (!listeners || listeners.size === 0) {
      return;
    }

    for (const handler of listeners) {
      try {
        await handler(event);
      } catch (error) {
        if (isAppError(error)) {
          throw error;
        }
        throw new ExternalProviderError(
          `Event handler failed for "${event.eventType}".`,
          error,
          {
            provider: 'eventbus-memory',
            eventType: event.eventType,
            eventId: event.eventId,
          }
        );
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}
