import type { Locale } from './i18n';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusDescriptor {
  label: string;
  tone: StatusTone;
  icon:
    | 'check'
    | 'clock'
    | 'alert'
    | 'error'
    | 'wrench'
    | 'circle'
    | 'archive'
    | 'inbox'
    | 'clipboard'
    | 'package';
}

export function getTicketStatusMeta(status: string, locale: Locale): StatusDescriptor {
  const isTh = locale === 'th';
  switch (status) {
    case 'open':
      return { label: isTh ? 'เปิดงานใหม่' : 'Open', tone: 'warning', icon: 'alert' };
    case 'in_progress':
      return { label: isTh ? 'กำลังซ่อม' : 'In Progress', tone: 'info', icon: 'wrench' };
    case 'resolved':
      return { label: isTh ? 'ซ่อมเสร็จแล้ว' : 'Resolved', tone: 'success', icon: 'check' };
    case 'closed':
      return { label: isTh ? 'ปิดงานแล้ว' : 'Closed', tone: 'neutral', icon: 'archive' };
    default:
      return { label: isTh ? 'ไม่ทราบสถานะ' : 'Unknown', tone: 'neutral', icon: 'circle' };
  }
}

export function getTicketSeverityMeta(severity: string, locale: Locale): StatusDescriptor {
  const isTh = locale === 'th';
  switch (severity) {
    case 'low':
      return { label: isTh ? 'ต่ำ' : 'Low', tone: 'neutral', icon: 'circle' };
    case 'medium':
      return { label: isTh ? 'ปานกลาง' : 'Medium', tone: 'warning', icon: 'clock' };
    case 'high':
      return { label: isTh ? 'สูง' : 'High', tone: 'error', icon: 'alert' };
    case 'critical':
      return { label: isTh ? 'เร่งด่วนมาก' : 'Critical', tone: 'error', icon: 'error' };
    default:
      return { label: isTh ? 'ไม่ทราบสถานะ' : 'Unknown', tone: 'neutral', icon: 'circle' };
  }
}

export function getAssetStatusMeta(status: string, locale: Locale): StatusDescriptor {
  const isTh = locale === 'th';
  switch (status) {
    case 'active':
      return { label: isTh ? 'ใช้งานปกติ' : 'Active', tone: 'success', icon: 'check' };
    case 'maintenance':
      return { label: isTh ? 'กำลังซ่อม' : 'Maintenance', tone: 'warning', icon: 'wrench' };
    case 'retired':
      return { label: isTh ? 'ปลดระวาง' : 'Retired', tone: 'neutral', icon: 'archive' };
    default:
      return { label: isTh ? 'ไม่ทราบสถานะ' : 'Unknown', tone: 'neutral', icon: 'circle' };
  }
}

export function getShiftStatusMeta(
  state: 'pending' | 'on_shift' | 'completed',
  locale: Locale
): StatusDescriptor {
  const isTh = locale === 'th';
  switch (state) {
    case 'pending':
      return { label: isTh ? 'รอเข้างาน' : 'Pending', tone: 'neutral', icon: 'clock' };
    case 'on_shift':
      return { label: isTh ? 'กำลังปฏิบัติงาน' : 'On Shift', tone: 'info', icon: 'clipboard' };
    case 'completed':
      return { label: isTh ? 'ออกกะแล้ว' : 'Completed', tone: 'success', icon: 'check' };
  }
}

export function getBranchActiveMeta(isActive: boolean, locale: Locale): StatusDescriptor {
  const isTh = locale === 'th';
  return isActive
    ? { label: isTh ? 'เปิดใช้งาน' : 'Active', tone: 'success', icon: 'check' }
    : { label: isTh ? 'ปิดชั่วคราว' : 'Inactive', tone: 'neutral', icon: 'archive' };
}
