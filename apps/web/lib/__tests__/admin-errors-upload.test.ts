import { describe, expect, it } from 'vitest';
import { localizeAdminError } from '../admin-errors';
import {
  MAX_ADMIN_UPLOAD_BYTES,
  parseAdminUploadResponse,
  validateAdminUploadSize,
} from '../admin-upload';
import { en } from '../i18n/dictionaries/en';
import { th } from '../i18n/dictionaries/th';

describe('admin error localization', () => {
  it('translates known backend errors to Thai and English', () => {
    expect(
      localizeAdminError('Only owners or managers can upload or delete documents.', 'th')
    ).toBe('เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการเอกสารได้');
    expect(
      localizeAdminError('Only owners or managers can upload or delete documents.', 'en')
    ).toBe('Only owners or managers can upload or delete documents.');

    expect(
      localizeAdminError('Only owners or managers can access financial records.', 'th')
    ).toBe('เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเข้าถึงข้อมูลการเงินได้');
    expect(
      localizeAdminError('Only owners or managers can access financial records.', 'en')
    ).toBe('Only owners or managers can access financial records.');

    expect(localizeAdminError('Only owners or managers can modify assets.', 'th')).toBe(
      'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการเครื่องและอุปกรณ์ได้'
    );
    expect(localizeAdminError('Only owners or managers can modify assets.', 'en')).toBe(
      'Only owners or managers can modify assets.'
    );

    expect(localizeAdminError('Branch not found.', 'th')).toBe('ไม่พบข้อมูลสาขานี้ในระบบ');
    expect(localizeAdminError('Invalid login credentials', 'th')).toBe(
      'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
    );
    expect(localizeAdminError('Invalid login credentials', 'en')).toBe(
      'Invalid email or password.'
    );
  });

  it('falls back safely on network/JSON errors', () => {
    expect(localizeAdminError('Unexpected token < in JSON', 'en')).toBe(
      'Something went wrong. Please try again.'
    );
    expect(localizeAdminError('Failed to fetch', 'th')).toBe(
      'เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง'
    );
  });
});

describe('admin upload validation & safe response parsing', () => {
  it('rejects empty files and files exceeding 4MB with localized errors', () => {
    expect(validateAdminUploadSize(0, 'en')).toContain('empty');
    expect(validateAdminUploadSize(0, 'th')).toContain('ว่างเปล่า');
    expect(validateAdminUploadSize(MAX_ADMIN_UPLOAD_BYTES, 'en')).toBeNull();
    expect(validateAdminUploadSize(MAX_ADMIN_UPLOAD_BYTES + 1, 'en')).toContain('4 MB');
    expect(validateAdminUploadSize(MAX_ADMIN_UPLOAD_BYTES + 1, 'th')).toContain('4 MB');
  });

  it('returns fileKey on valid JSON 200 response', async () => {
    const res = new Response(
      JSON.stringify({ fileKey: 'org/branch/docs/2026-12/file.pdf' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    await expect(parseAdminUploadResponse(res, 'en')).resolves.toBe(
      'org/branch/docs/2026-12/file.pdf'
    );
  });

  it('handles HTML 413 and 502 error pages without throwing SyntaxError', async () => {
    const res413 = new Response('<html><body>413 Payload Too Large</body></html>', {
      status: 413,
      headers: { 'Content-Type': 'text/html' },
    });
    await expect(parseAdminUploadResponse(res413, 'th')).rejects.toThrow('4 MB');

    const res502 = new Response('<html><body>502 Bad Gateway</body></html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    });
    await expect(parseAdminUploadResponse(res502, 'en')).rejects.toThrow(
      'File upload failed. Please try again.'
    );
  });

  it('localizes JSON error payloads via translateError callback', async () => {
    const res403 = new Response(
      JSON.stringify({ error: 'Only owners or managers can upload or delete documents.' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
    await expect(
      parseAdminUploadResponse(res403, 'th', localizeAdminError)
    ).rejects.toThrow('เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถจัดการเอกสารได้');
  });
});

describe('admin i18n dictionary integrity', () => {
  it('avoids raw arrow/plus symbols in button/link copy (rendered via Lucide icons instead)', () => {
    expect(en.dashboard.recordTransaction).not.toMatch(/^\+/);
    expect(th.dashboard.recordTransaction).not.toMatch(/^\+/);
    expect(en.dashboard.openDocVault).not.toContain('→');
    expect(th.dashboard.openDocVault).not.toContain('→');
    expect(en.branches.backToBranches).not.toContain('←');
    expect(th.branches.backToBranches).not.toContain('←');
  });

  it('keeps assets.categories including vending and cctv in parity across en and th', () => {
    expect(Object.keys(th.assets.categories).sort()).toEqual(
      Object.keys(en.assets.categories).sort()
    );
    expect(en.assets.categories.vending).toBeTruthy();
    expect(th.assets.categories.vending).toBeTruthy();
    expect(en.assets.categories.cctv).toBeTruthy();
    expect(th.assets.categories.cctv).toBeTruthy();
  });
});
