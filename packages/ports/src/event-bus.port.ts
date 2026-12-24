import type { TenantContext } from '@laundro/kernel';

export interface AppDomainEvent<T = unknown> {
  eventId: string;
  eventType: string;
  occurredAt: Date;
  tenant: TenantContext;
  payload: T;
}

export type DomainEventHandler<T = unknown> = (event: AppDomainEvent<T>) => Promise<void>;

export interface EventBusPort {
  publish<T>(event: AppDomainEvent<T>): Promise<void>;
  subscribe<T>(eventType: string, handler: DomainEventHandler<T>): void;
}
