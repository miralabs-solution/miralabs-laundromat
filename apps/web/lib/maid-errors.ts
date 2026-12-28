import { isAppError } from '@laundro/kernel';
import type { Locale } from './i18n';

const EXACT_ERROR_MAP: Array<{ match: string; th: string; en: string }> = [
  {
    match: 'Invalid phone number or PIN.',
    th: 'เบอร์โทรศัพท์หรือรหัส PIN ไม่ถูกต้อง',
    en: 'Invalid phone number or PIN.',
  },
  {
    match: 'This staff account has been deactivated.',
    th: 'บัญชีพนักงานนี้ถูกปิดใช้งานแล้ว กรุณาติดต่อเจ้าของร้าน',
    en: 'This staff account has been deactivated. Please contact the shop owner.',
  },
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
    match: 'You already have an active shift. Please check out first.',
    th: 'คุณมีกะงานที่เปิดอยู่แล้ว กรุณาเช็กเอาต์ออกงานก่อน',
    en: 'You already have an active shift. Please check out first.',
  },
  {
    match: 'Active attendance log not found.',
    th: 'ไม่พบกะงานที่เปิดอยู่ในขณะนี้',
    en: 'Active shift was not found.',
  },
  {
    match: 'This shift has already been checked out.',
    th: 'กะงานนี้ถูกเช็กเอาต์เรียบร้อยแล้ว',
    en: 'This shift has already been checked out.',
  },
  {
    match: 'Attendance log not found.',
    th: 'ไม่พบข้อมูลการลงเวลาเข้างาน',
    en: 'Attendance record was not found.',
  },
  {
    match: 'You can only submit reports for your own shift.',
    th: 'คุณสามารถส่งรายงานได้เฉพาะกะงานของตนเองเท่านั้น',
    en: 'You can only submit reports for your own shift.',
  },
  {
    match: 'Machine QR code was not found in your organization.',
    th: 'ไม่พบรหัส QR เครื่องนี้ในระบบของร้าน',
    en: 'Machine QR code was not found in your organization.',
  },
  {
    match: 'Scanned machine QR code is invalid.',
    th: 'รหัส QR เครื่องที่สแกนไม่ถูกต้อง',
    en: 'Scanned machine QR code is invalid.',
  },
  {
    match: 'Selected machine was not found.',
    th: 'ไม่พบเครื่องที่เลือกในระบบ',
    en: 'Selected machine was not found.',
  },
  {
    match: 'Target branch was not found in your organization.',
    th: 'ไม่พบสาขาที่ระบุในระบบของร้าน',
    en: 'Target branch was not found in your organization.',
  },
  {
    match: 'Branch could not be determined for this issue report.',
    th: 'ไม่สามารถระบุสาขาสำหรับใบแจ้งซ่อมนี้ได้',
    en: 'Branch could not be determined for this issue report.',
  },
  {
    match: 'Image file is required.',
    th: 'กรุณาเลือกรูปภาพก่อนอัปโหลด',
    en: 'An image file is required.',
  },
  {
    match: 'branchId is required.',
    th: 'กรุณาเลือกสาขาก่อนอัปโหลดรูปภาพ',
    en: 'Please select a branch before uploading a photo.',
  },
  {
    match: 'Compressed image exceeds maximum allowed size (300KB).',
    th: 'ไฟล์รูปภาพมีขนาดใหญ่เกินกำหนด (สูงสุด 300 KB) กรุณาถ่ายรูปใหม่อีกครั้ง',
    en: 'Compressed image exceeds the maximum allowed size (300 KB). Please retake the photo.',
  },
  {
    match: 'Compressed image must be non-empty and under 300KB.',
    th: 'ไฟล์รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินกำหนด กรุณาถ่ายรูปใหม่อีกครั้ง',
    en: 'Image file is empty or exceeds the maximum size (300 KB). Please retake the photo.',
  },
  {
    match: 'Failed to process photo upload.',
    th: 'อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    en: 'Failed to upload photo. Please try again.',
  },
  {
    match: 'Photo upload failed.',
    th: 'อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    en: 'Photo upload failed. Please try again.',
  },
  {
    match: 'Failed to check in.',
    th: 'ไม่สามารถลงเวลาเข้างานได้ กรุณาลองใหม่อีกครั้ง',
    en: 'Failed to check in. Please try again.',
  },
  {
    match: 'Failed to check out.',
    th: 'ไม่สามารถเช็กเอาต์ออกงานได้ กรุณาลองใหม่อีกครั้ง',
    en: 'Failed to check out. Please try again.',
  },
  {
    match: 'Failed to submit shift report.',
    th: 'ส่งรายงานประจำกะไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    en: 'Failed to submit shift report. Please try again.',
  },
  {
    match: 'Failed to submit issue report.',
    th: 'ส่งใบแจ้งซ่อมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    en: 'Failed to submit issue report. Please try again.',
  },
  {
    match: 'Unable to look up machine QR code.',
    th: 'ไม่สามารถตรวจสอบรหัส QR เครื่องได้ กรุณาลองใหม่อีกครั้ง',
    en: 'Unable to look up machine QR code. Please try again.',
  },
  {
    match: 'Unable to look up branch QR code.',
    th: 'ไม่สามารถตรวจสอบรหัส QR สาขาได้ กรุณาลองใหม่อีกครั้ง',
    en: 'Unable to look up branch QR code. Please try again.',
  },
  {
    match: 'Meter reading must be a non-negative number',
    th: 'เลขมิเตอร์ต้องเป็นตัวเลขที่ไม่ติดลบ',
    en: 'Meter reading must be a non-negative number.',
  },
  {
    match: 'Issue title must be at least 2 characters',
    th: 'หัวข้อปัญหาต้องมีความยาวอย่างน้อย 2 ตัวอักษร',
    en: 'Issue title must be at least 2 characters.',
  },
  {
    match: 'Invalid or expired invite link.',
    th: 'ลิงก์เชิญไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอให้เจ้าของร้านสร้างลิงก์ใหม่',
    en: 'Invite link is invalid or expired. Please ask the owner for a new link.',
  },
  {
    match: 'Invited branch no longer exists.',
    th: 'ไม่พบสาขาที่ระบุในลิงก์เชิญแล้ว',
    en: 'The invited branch no longer exists.',
  },
  {
    match: 'Invited branch not found.',
    th: 'ไม่พบสาขาที่ระบุในลิงก์เชิญ',
    en: 'The invited branch was not found.',
  },
  {
    match: 'Branch check-in QR token is required.',
    th: 'กรุณาสแกน QR เช็กอินประจำสาขา',
    en: 'Branch check-in QR token is required.',
  },
  {
    match: 'ไม่พบรหัส QR สาขานี้ในองค์กรของคุณ กรุณาสแกน QR เช็กอินประจำสาขาใหม่อีกครั้ง',
    th: 'ไม่พบรหัส QR สาขานี้ในองค์กรของคุณ กรุณาสแกน QR เช็กอินประจำสาขาใหม่อีกครั้ง',
    en: 'Branch QR code was not found in your organization. Please scan a valid branch check-in QR.',
  },
  {
    match: 'ไม่พบสาขาที่เลือกในองค์กรของคุณ กรุณาเลือกสาขาใหม่อีกครั้ง',
    th: 'ไม่พบสาขาที่เลือกในองค์กรของคุณ กรุณาเลือกสาขาใหม่อีกครั้ง',
    en: 'Selected branch was not found in your organization. Please choose another branch.',
  },
  {
    match: 'กรุณาเลือกสาขาหรือสแกน QR เช็กอินประจำสาขา',
    th: 'กรุณาเลือกสาขาหรือสแกน QR เช็กอินประจำสาขา',
    en: 'Please select a branch or scan the branch check-in QR.',
  },
];

export function localizeMaidError(
  errorOrMessage: unknown,
  locale: Locale,
  fallback?: string
): string {
  const isTh = locale === 'th';
  const defaultFallback =
    fallback ??
    (isTh
      ? 'เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง'
      : 'Something went wrong. Please check your connection and try again.');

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

  for (const entry of EXACT_ERROR_MAP) {
    if (raw === entry.match) {
      return isTh ? entry.th : entry.en;
    }
  }

  // Dynamic patterns: Photo required for checklist item "..."
  const photoRequiredMatch = /^Photo is required for checklist item "(.+)"\.?$/.exec(raw);
  if (photoRequiredMatch?.[1]) {
    return isTh
      ? `กรุณาถ่ายรูปยืนยันสำหรับรายการ "${photoRequiredMatch[1]}"`
      : `Photo proof is required for "${photoRequiredMatch[1]}".`;
  }

  // Dynamic pattern: Too many PIN attempts / rate limit
  if (/too many/i.test(raw) && /pin|attempt/i.test(raw)) {
    const minutesMatch = /(\d+)\s*minute/i.exec(raw);
    if (minutesMatch?.[1]) {
      return isTh
        ? `กรอกรหัส PIN ผิดหลายครั้ง กรุณารอ ${minutesMatch[1]} นาทีแล้วลองใหม่อีกครั้ง`
        : raw;
    }
    return isTh
      ? 'กรอกรหัส PIN ผิดหลายครั้ง กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
      : raw;
  }

  // Dynamic pattern: Thai unassigned branch error -> EN
  const unassignedThMatch = /^คุณยังไม่ได้รับมอบหมายให้เข้างานที่สาขา "(.+)"$/.exec(raw);
  if (unassignedThMatch?.[1]) {
    return isTh
      ? raw
      : `You are not assigned to check in at "${unassignedThMatch[1]}".`;
  }

  // Dynamic pattern: Thai QR mismatch branch error -> EN
  const qrMismatchThMatch = /^QR Code นี้เป็นของสาขา "(.+)" ไม่ตรงกับสาขาที่คุณเลือก/.exec(raw);
  if (qrMismatchThMatch?.[1]) {
    return isTh
      ? raw
      : `This QR code belongs to "${qrMismatchThMatch[1]}", which does not match your selected branch.`;
  }

  // Dynamic pattern: Thai geofence distance error -> EN
  const geofenceThMatch =
    /^พิกัดของคุณอยู่ห่างจากสาขา "(.+)" (\d+) ม\. \(อนุญาตไม่เกิน ±(\d+) ม\.\)/.exec(raw);
  if (geofenceThMatch?.[1] && geofenceThMatch[2] && geofenceThMatch[3]) {
    return isTh
      ? raw
      : `You are ${geofenceThMatch[2]} m away from "${geofenceThMatch[1]}" (allowed ±${geofenceThMatch[3]} m). Move closer, verify your branch, or add a GPS exception note.`;
  }

  // Dynamic pattern: Max 5 photos from Zod
  if (/array must contain at most 5/i.test(raw) || /too_big/i.test(raw)) {
    return isTh
      ? 'แนบรูปภาพได้สูงสุด 5 รูปเท่านั้น'
      : 'You can attach up to 5 photos maximum.';
  }

  // Network / fetch errors
  if (
    /failed to fetch|networkerror|load failed|unexpected token|json/i.test(raw)
  ) {
    return defaultFallback;
  }

  return raw;
}
