export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface NotifyAlertPayload {
  channelTarget: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  imageUrl?: string;
  actionUrl?: string;
}

export interface NotifyPort {
  sendAlert(payload: NotifyAlertPayload): Promise<{ success: boolean; messageId?: string }>;
}
