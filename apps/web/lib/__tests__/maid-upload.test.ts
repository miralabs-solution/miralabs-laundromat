import { describe, expect, it } from 'vitest';
import { localizeMaidError } from '../maid-errors';
import { parseUploadResponse } from '../maid-upload';

describe('maid error localization', () => {
  it('maps English backend errors to Thai when locale is th', () => {
    expect(localizeMaidError('Invalid phone number or PIN.', 'th')).toBe(
      'เบอร์โทรศัพท์หรือรหัส PIN ไม่ถูกต้อง'
    );
    expect(
      localizeMaidError('Photo is required for checklist item "เช็ดพื้น".', 'th')
    ).toBe('กรุณาถ่ายรูปยืนยันสำหรับรายการ "เช็ดพื้น"');
  });

  it('maps Thai backend errors to English when locale is en', () => {
    expect(
      localizeMaidError(
        'คุณยังไม่ได้รับมอบหมายให้เข้างานที่สาขา "สุขุมวิท 71"',
        'en'
      )
    ).toBe('You are not assigned to check in at "สุขุมวิท 71".');
    expect(
      localizeMaidError(
        'พิกัดของคุณอยู่ห่างจากสาขา "สุขุมวิท 71" 250 ม. (อนุญาตไม่เกิน ±100 ม.) กรุณาขยับเข้าใกล้หน้าร้าน',
        'en'
      )
    ).toContain('250 m away from "สุขุมวิท 71" (allowed ±100 m)');
  });

  it('maps max photo validation errors cleanly', () => {
    expect(
      localizeMaidError('Array must contain at most 5 element(s)', 'th')
    ).toBe('แนบรูปภาพได้สูงสุด 5 รูปเท่านั้น');
    expect(
      localizeMaidError('Array must contain at most 5 element(s)', 'en')
    ).toBe('You can attach up to 5 photos maximum.');
  });
});

describe('maid upload response parsing', () => {
  it('returns fileKey on 200 JSON success', async () => {
    const res = new Response(JSON.stringify({ fileKey: 'org/branch/ops/2026-12/a.webp' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    await expect(parseUploadResponse(res, 'en')).resolves.toBe(
      'org/branch/ops/2026-12/a.webp'
    );
  });

  it('handles non-JSON HTML error responses gracefully without SyntaxError', async () => {
    const res = new Response('<html><body>502 Bad Gateway</body></html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    });
    await expect(parseUploadResponse(res, 'th')).rejects.toThrow(
      'อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
    );
  });

  it('handles 413 Payload Too Large HTML error cleanly', async () => {
    const res = new Response('<h1>413 Request Entity Too Large</h1>', {
      status: 413,
      headers: { 'Content-Type': 'text/html' },
    });
    await expect(parseUploadResponse(res, 'en')).rejects.toThrow(
      'Image file is too large. Please retake the photo.'
    );
  });
});
