import {
  TICKET_CREATED_EVENT,
  type TicketCreatedPayload,
} from '@laundro/mod-asset';
import {
  createTenantScopedStorage,
  type EventBusPort,
  type NotifyPort,
  type StoragePort,
} from '@laundro/ports';

const MEDIA_BUCKET = 'shop-media';
const SIGNED_URL_TTL_SECONDS = 3600;

export interface TicketAlertListenerDeps {
  eventBus: EventBusPort;
  storage: StoragePort;
  notify: NotifyPort;
  appBaseUrl: string;
  onDeliveryError?: (error: unknown) => void;
}

export function registerTicketCreatedAlertListener({
  eventBus,
  storage,
  notify,
  appBaseUrl,
  onDeliveryError,
}: TicketAlertListenerDeps): void {
  const normalizedBaseUrl = appBaseUrl.replace(/\/+$/, '');

  eventBus.subscribe<TicketCreatedPayload>(TICKET_CREATED_EVENT, async (event) => {
    const payload = event.payload;
    const firstPhotoKey = payload.photoKeys[0];

    let imageUrl: string | undefined;
    if (firstPhotoKey) {
      try {
        const scopedStorage = createTenantScopedStorage(storage, payload.orgId);
        imageUrl = await scopedStorage.getSignedUrl(
          MEDIA_BUCKET,
          firstPhotoKey,
          SIGNED_URL_TTL_SECONDS
        );
      } catch (error) {
        if (onDeliveryError) {
          onDeliveryError(error);
        }
      }
    }

    const machineLine = payload.assetCode
      ? `Machine: ${payload.assetCode}${payload.assetName ? ` — ${payload.assetName}` : ''}`
      : 'Scope: General Shop Issue';

    const title = `${payload.branchName}: ${payload.title}`;
    const message = [
      `Branch: ${payload.branchName}`,
      machineLine,
      `Severity: ${payload.severity.toUpperCase()}`,
      `Details: ${payload.description}`,
    ].join('\n');

    const actionUrl = `${normalizedBaseUrl}/admin/tickets?ticketId=${encodeURIComponent(
      payload.ticketId
    )}`;

    try {
      await notify.sendAlert({
        channelTarget: payload.telegramChatId ?? '',
        title,
        message,
        severity: payload.severity,
        ...(imageUrl ? { imageUrl } : {}),
        actionUrl,
      });
    } catch (error) {
      if (onDeliveryError) {
        onDeliveryError(error);
        return;
      }
      throw error;
    }
  });
}
