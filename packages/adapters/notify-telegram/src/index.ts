import {
  ExternalProviderError,
  ValidationError,
  isAppError,
} from '@laundro/kernel';
import type { AlertSeverity, NotifyAlertPayload, NotifyPort } from '@laundro/ports';

export interface TelegramNotifyAdapterConfig {
  botToken: string;
  defaultChatId?: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

interface TelegramApiResponse {
  ok: boolean;
  description?: string;
  error_code?: number;
  result?: {
    message_id?: number;
  };
}

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  low: '[LOW]',
  medium: '[MEDIUM]',
  high: '[HIGH]',
  critical: '[CRITICAL]',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export class TelegramNotifyAdapter implements NotifyPort {
  private readonly botToken: string;
  private readonly defaultChatId?: string;
  private readonly apiBaseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: TelegramNotifyAdapterConfig) {
    if (!config.botToken.trim()) {
      throw new ValidationError('TelegramNotifyAdapter requires a non-empty botToken.');
    }
    this.botToken = config.botToken;
    this.defaultChatId = config.defaultChatId;
    this.apiBaseUrl = (config.apiBaseUrl ?? 'https://api.telegram.org').replace(/\/+$/, '');
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async sendAlert(
    payload: NotifyAlertPayload
  ): Promise<{ success: boolean; messageId?: string }> {
    const chatId = payload.channelTarget.trim() || this.defaultChatId?.trim();
    if (!chatId) {
      throw new ValidationError(
        'Telegram notification requires channelTarget or defaultChatId.'
      );
    }

    const formattedText = [
      `<b>${SEVERITY_LABEL[payload.severity]} ${escapeHtml(payload.title)}</b>`,
      escapeHtml(payload.message),
    ].join('\n\n');

    const replyMarkup = payload.actionUrl
      ? {
          inline_keyboard: [[{ text: 'View Details', url: payload.actionUrl }]],
        }
      : undefined;

    const usePhoto = Boolean(payload.imageUrl);
    const endpoint = `${this.apiBaseUrl}/bot${this.botToken}/${usePhoto ? 'sendPhoto' : 'sendMessage'}`;
    const body = usePhoto
      ? {
          chat_id: chatId,
          photo: payload.imageUrl,
          caption: formattedText,
          parse_mode: 'HTML',
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }
      : {
          chat_id: chatId,
          text: formattedText,
          parse_mode: 'HTML',
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        };

    try {
      const response = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await response.json().catch(() => null)) as TelegramApiResponse | null;

      if (!response.ok || !data?.ok) {
        throw new ExternalProviderError(
          data?.description ?? `Telegram API request failed with HTTP ${response.status}.`,
          data,
          {
            provider: 'telegram',
            status: response.status,
            errorCode: data?.error_code,
          }
        );
      }

      const messageId =
        data.result?.message_id !== undefined ? String(data.result.message_id) : undefined;

      return {
        success: true,
        ...(messageId ? { messageId } : {}),
      };
    } catch (error) {
      if (isAppError(error)) {
        throw error;
      }
      throw new ExternalProviderError(
        'Failed to deliver notification via Telegram Bot API.',
        error,
        { provider: 'telegram' }
      );
    }
  }
}
