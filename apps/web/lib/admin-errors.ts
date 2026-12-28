import { isAppError } from '@laundro/kernel';
import type { Locale } from './i18n';

const EXACT_ADMIN_ERROR_MAP: Array<{ match: string; th: string; en: string }> = [
  {
    match: 'Authentication required.',
    th: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
    en: 'Please sign in again.',
  },
  {
    match: 'Unauthorized',
    th: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
    en: 'Session expired. Please sign in again.',
  },
  {
    match: 'Maid accounts cannot access admin operations.',
    th: 'บัญชีแม่บ้านไม่สามารถใช้งานระบบจัดการเจ้าของร้านได้',
    en: 'Maid accounts cannot access admin operations.',
  },
  {
    match: 'Forbidden',
    th: 'บัญชีของคุณไม่มีสิทธิ์ดำเนินการนี้',
    en: 'You do not have permission to perform this action.',
  },
  {
    match: 'Only organization owners can perform this action.',
    th: 'เฉพาะเจ้าของร้านเท่านั้นที่สามารถดำเนินการนี้ได้',
    en: 'Only organization owners can perform this action.',
  },
  {
    match: 'Only owners or managers can manage branches.',
    th: 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการสาขาได้',
    en: 'Only owners or managers can manage branches.',
  },
  {
    match: 'Only owners or managers can configure checklist templates.',
    th: 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถตั้งค่าเช็กลิสต์ได้',
    en: 'Only owners or managers can configure checklist templates.',
  },
  {
    match: 'Only owners, managers, or technicians can update tickets.',
    th: 'เฉพาะเจ้าของร้าน ผู้จัดการ หรือช่างซ่อมเท่านั้นที่สามารถอัปเดตใบแจ้งซ่อมได้',
    en: 'Only owners, managers, or technicians can update tickets.',
  },
  {
    match: 'Only owners or managers can upload or delete documents.',
    th: 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการเอกสารได้',
    en: 'Only owners or managers can upload or delete documents.',
  },
  {
    match: 'Only owners or managers can access financial records.',
    th: 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเข้าถึงข้อมูลการเงินได้',
    en: 'Only owners or managers can access financial records.',
  },
  {
    match: 'Only owners or managers can modify assets.',
    th: 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการเครื่องและอุปกรณ์ได้',
    en: 'Only owners or managers can modify assets.',
  },
  {
    match: 'Organization name must be at least 2 characters',
    th: 'ชื่อองค์กรต้องมีความยาวอย่างน้อย 2 ตัวอักษร',
    en: 'Organization name must be at least 2 characters.',
  },
  {
    match: 'Display name is required',
    th: 'กรุณากรอกชื่อ-นามสกุล',
    en: 'Display name is required.',
  },
  {
    match: 'Phone number is required',
    th: 'กรุณากรอกเบอร์โทรศัพท์',
    en: 'Phone number is required.',
  },
  {
    match: 'Branch name must be at least 2 characters',
    th: 'ชื่อสาขาต้องมีความยาวอย่างน้อย 2 ตัวอักษร',
    en: 'Branch name must be at least 2 characters.',
  },
  {
    match: 'Latitude must be between -90 and 90',
    th: 'ละติจูดต้องอยู่ระหว่าง -90 ถึง 90',
    en: 'Latitude must be between -90 and 90.',
  },
  {
    match: 'Longitude must be between -180 and 180',
    th: 'ลองจิจูดต้องอยู่ระหว่าง -180 ถึง 180',
    en: 'Longitude must be between -180 and 180.',
  },
  {
    match: 'Check-in radius must be at least 10 meters',
    th: 'รัศมีเช็กอินต้องไม่น้อยกว่า 10 เมตร',
    en: 'Check-in radius must be at least 10 meters.',
  },
  {
    match: 'Check-in radius cannot exceed 5000 meters',
    th: 'รัศมีเช็กอินต้องไม่เกิน 5,000 เมตร',
    en: 'Check-in radius cannot exceed 5,000 meters.',
  },
  {
    match: 'Branch not found.',
    th: 'ไม่พบข้อมูลสาขานี้ในระบบ',
    en: 'Branch not found.',
  },
  {
    match: 'Target branch not found in organization.',
    th: 'ไม่พบสาขาที่ระบุในองค์กรของคุณ',
    en: 'Target branch was not found in your organization.',
  },
  {
    match: 'Target branch not found in your organization.',
    th: 'ไม่พบสาขาที่ระบุในองค์กรของคุณ',
    en: 'Target branch was not found in your organization.',
  },
  {
    match: 'Asset not found.',
    th: 'ไม่พบข้อมูลเครื่องนี้ในระบบ',
    en: 'Asset not found.',
  },
  {
    match: 'A record with the same unique value already exists.',
    th: 'ข้อมูลนี้ซ้ำกับรายการที่มีอยู่แล้วในระบบ',
    en: 'A record with the same unique value already exists.',
  },
  {
    match: 'Checklist title must be at least 2 characters',
    th: 'รายละเอียดงานต้องมีความยาวอย่างน้อย 2 ตัวอักษร',
    en: 'Checklist item description must be at least 2 characters.',
  },
  {
    match: 'Checklist template not found.',
    th: 'ไม่พบรายการเช็กลิสต์นี้ในระบบ',
    en: 'Checklist template not found.',
  },
  {
    match: 'Ticket not found.',
    th: 'ไม่พบใบแจ้งซ่อมนี้ในระบบ',
    en: 'Ticket not found.',
  },
  {
    match: 'Repair cost must be a valid non-negative amount.',
    th: 'ค่าซ่อมต้องเป็นตัวเลขที่ไม่ติดลบ',
    en: 'Repair cost must be a valid non-negative amount.',
  },
  {
    match: 'Amount must be a positive number in THB.',
    th: 'จำนวนเงินต้องเป็นตัวเลขมากกว่า 0 บาท',
    en: 'Amount must be a positive number in THB.',
  },
  {
    match: 'Document not found.',
    th: 'ไม่พบเอกสารนี้ในระบบ',
    en: 'Document not found.',
  },
  {
    match: 'Document file size cannot exceed 10MB.',
    th: 'ขนาดไฟล์เอกสารต้องไม่เกิน 10 MB',
    en: 'Document file size cannot exceed 10 MB.',
  },
  {
    match: 'Compressed receipt image must be non-empty and under 300KB.',
    th: 'รูปใบเสร็จต้องมีขนาดไม่เกิน 300 KB กรุณาลองอัปโหลดใหม่',
    en: 'Compressed receipt image must be non-empty and under 300 KB.',
  },
  {
    match: 'File is required.',
    th: 'กรุณาเลือกไฟล์ก่อนอัปโหลด',
    en: 'Please select a file before uploading.',
  },
  {
    match: 'branchId is required.',
    th: 'กรุณาเลือกสาขาก่อนอัปโหลดไฟล์',
    en: 'Please select a branch before uploading a file.',
  },
  {
    match: 'PIN must be 4 to 6 digits',
    th: 'รหัส PIN ต้องเป็นตัวเลข 4–6 หลัก',
    en: 'PIN must be 4 to 6 digits.',
  },
  {
    match: 'You cannot deactivate your own account.',
    th: 'ไม่สามารถปิดใช้งานบัญชีของตนเองได้',
    en: 'You cannot deactivate your own account.',
  },
  {
    match: 'Owner accounts cannot be deactivated.',
    th: 'ไม่สามารถปิดใช้งานบัญชีเจ้าของร้านได้',
    en: 'Owner accounts cannot be deactivated.',
  },
  {
    match: 'Owner accounts do not use staff PINs.',
    th: 'บัญชีเจ้าของร้านไม่ได้ใช้งานรหัส PIN พนักงาน',
    en: 'Owner accounts do not use staff PINs.',
  },
  {
    match: 'Only maid accounts use staff PINs.',
    th: 'เฉพาะบัญชีแม่บ้านเท่านั้นที่ใช้งานรหัส PIN พนักงาน',
    en: 'Only maid accounts use staff PINs.',
  },
  {
    match: 'Only organization owners can manage manager accounts.',
    th: 'เฉพาะเจ้าของร้านเท่านั้นที่สามารถจัดการบัญชีผู้จัดการได้',
    en: 'Only organization owners can manage manager accounts.',
  },
  {
    match: 'Owner accounts cannot be restricted to specific branches.',
    th: 'ไม่สามารถจำกัดสาขาของบัญชีเจ้าของร้านได้',
    en: 'Owner accounts cannot be restricted to specific branches.',
  },
  {
    match: 'This staff account has been deactivated.',
    th: 'บัญชีพนักงานนี้ถูกปิดใช้งานแล้ว',
    en: 'This staff account has been deactivated.',
  },
  {
    match: 'Team member not found in your organization.',
    th: 'ไม่พบพนักงานรายนี้ในองค์กรของคุณ',
    en: 'Team member not found in your organization.',
  },
  {
    match: 'Shift record not found.',
    th: 'ไม่พบข้อมูลกะงานนี้ในระบบ',
    en: 'Shift record not found.',
  },
  {
    match: 'Invalid login credentials',
    th: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
    en: 'Invalid email or password.',
  },
  {
    match: 'Unable to sign in. Please check your credentials.',
    th: 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบอีเมลและรหัสผ่าน',
    en: 'Unable to sign in. Please check your email and password.',
  },
  {
    match: 'Unable to create owner account.',
    th: 'ไม่สามารถสร้างบัญชีเจ้าของร้านได้ กรุณาลองใหม่อีกครั้ง',
    en: 'Unable to create owner account. Please try again.',
  },
];

export function localizeAdminError(
  errorOrMessage: unknown,
  locale: Locale,
  fallback?: string
): string {
  const isTh = locale === 'th';
  const defaultFallback =
    fallback ??
    (isTh
      ? 'เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง'
      : 'Something went wrong. Please try again.');

  const raw =
    typeof errorOrMessage === 'string'
      ? errorOrMessage.trim()
      : isAppError(errorOrMessage)
        ? errorOrMessage.message.trim()
        : errorOrMessage instanceof Error
          ? errorOrMessage.message.trim()
          : '';

  if (!raw) {
    return defaultFallback;
  }

  for (const entry of EXACT_ADMIN_ERROR_MAP) {
    if (raw === entry.match) {
      return isTh ? entry.th : entry.en;
    }
  }

  if (/invalid login credentials|invalid email or password/i.test(raw)) {
    return isTh ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'Invalid email or password.';
  }

  if (/already registered|already exists/i.test(raw)) {
    return isTh
      ? 'ข้อมูลนี้ถูกใช้งานแล้วในระบบ กรุณาตรวจสอบอีกครั้ง'
      : 'This value is already in use. Please check and try again.';
  }

  if (/failed to fetch|networkerror|load failed|unexpected token|json/i.test(raw)) {
    return defaultFallback;
  }

  return raw;
}
