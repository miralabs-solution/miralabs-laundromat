'use client';

import type { Locale } from './i18n';
import { localizeMaidError } from './maid-errors';

export async function parseUploadResponse(
  res: Response,
  locale: Locale
): Promise<string> {
  const isTh = locale === 'th';
  const fallback = isTh
    ? 'อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
    : 'Photo upload failed. Please try again.';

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
      // Non-JSON response (e.g. HTML 502/504/413 proxy error page)
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error(
            isTh
              ? 'ขนาดไฟล์รูปภาพใหญ่เกินไป กรุณาถ่ายรูปใหม่อีกครั้ง'
              : 'Image file is too large. Please retake the photo.'
          );
        }
        throw new Error(fallback);
      }
      throw new Error(fallback);
    }
  }

  if (!res.ok || !parsed?.fileKey) {
    throw new Error(localizeMaidError(parsed?.error ?? '', locale, fallback));
  }

  return parsed.fileKey;
}

export async function uploadMaidPhoto({
  blob,
  branchId,
  module = 'ops',
  filename = 'photo.webp',
  locale = 'th',
}: {
  blob: Blob;
  branchId: string;
  module?: 'ops' | 'asset';
  filename?: string;
  locale?: Locale;
}): Promise<string> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('branchId', branchId);
  if (module !== 'ops') {
    form.append('module', module);
  }

  let res: Response;
  try {
    res = await fetch('/api/maid/upload', {
      method: 'POST',
      body: form,
    });
  } catch {
    throw new Error(
      locale === 'th'
        ? 'ไม่สามารถเชื่อมต่อเพื่ออัปโหลดรูปภาพได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
        : 'Network error while uploading photo. Please check your connection and try again.'
    );
  }

  return parseUploadResponse(res, locale);
}
