'use client';

import type { Locale } from './i18n';

/**
 * Vercel serverless request body limit is 4.5MB; enforce 4MB client-side
 * so oversized files fail fast with a clear localized message instead of HTML 413.
 */
export const MAX_ADMIN_UPLOAD_BYTES = 4 * 1024 * 1024;

export function validateAdminUploadSize(
  sizeBytes: number,
  locale: Locale
): string | null {
  if (sizeBytes <= 0) {
    return locale === 'th'
      ? 'ไฟล์ว่างเปล่า กรุณาเลือกไฟล์ใหม่อีกครั้ง'
      : 'Selected file is empty. Please choose another file.';
  }
  if (sizeBytes > MAX_ADMIN_UPLOAD_BYTES) {
    return locale === 'th'
      ? 'ขนาดไฟล์ใหญ่เกินกำหนด (สูงสุด 4 MB) กรุณาย่อขนาดไฟล์ก่อนอัปโหลด'
      : 'File exceeds the 4 MB upload limit. Please compress or choose a smaller file.';
  }
  return null;
}

export async function parseAdminUploadResponse(
  res: Response,
  locale: Locale,
  translateError?: (message: string, locale: Locale, fallback: string) => string
): Promise<string> {
  const isTh = locale === 'th';
  const fallback = isTh
    ? 'อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
    : 'File upload failed. Please try again.';

  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    throw new Error(fallback);
  }

  let parsed: { fileKey?: string; error?: string } | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as { fileKey?: string; error?: string };
    } catch {
      if (res.status === 413) {
        throw new Error(
          isTh
            ? 'ขนาดไฟล์ใหญ่เกินกำหนด (สูงสุด 4 MB) กรุณาย่อขนาดไฟล์แล้วลองใหม่'
            : 'File is too large (max 4 MB). Please choose a smaller file and try again.'
        );
      }
      throw new Error(fallback);
    }
  }

  if (!res.ok || !parsed?.fileKey) {
    const rawMsg = parsed?.error ?? '';
    if (res.status === 413) {
      throw new Error(
        isTh
          ? 'ขนาดไฟล์ใหญ่เกินกำหนด (สูงสุด 4 MB) กรุณาย่อขนาดไฟล์แล้วลองใหม่'
          : 'File is too large (max 4 MB). Please choose a smaller file and try again.'
      );
    }
    const message = translateError
      ? translateError(rawMsg, locale, fallback)
      : rawMsg || fallback;
    throw new Error(message);
  }

  return parsed.fileKey;
}

export async function uploadAdminFile({
  file,
  filename,
  branchId,
  module,
  locale,
  translateError,
}: {
  file: Blob;
  filename: string;
  branchId: string;
  module: 'finance' | 'docs' | 'branch';
  locale: Locale;
  translateError?: (message: string, locale: Locale, fallback: string) => string;
}): Promise<string> {
  const sizeError = validateAdminUploadSize(file.size, locale);
  if (sizeError) {
    throw new Error(sizeError);
  }

  const form = new FormData();
  form.append('file', file, filename);
  form.append('branchId', branchId);
  form.append('module', module);

  let res: Response;
  try {
    res = await fetch('/api/admin/upload', { method: 'POST', body: form });
  } catch {
    throw new Error(
      locale === 'th'
        ? 'ไม่สามารถเชื่อมต่อเพื่ออัปโหลดไฟล์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
        : 'Network error while uploading file. Please check your connection and try again.'
    );
  }

  return parseAdminUploadResponse(res, locale, translateError);
}
