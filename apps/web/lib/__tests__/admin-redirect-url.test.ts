import { describe, expect, it } from 'vitest';
import {
  buildAdminLoginRedirectUrl,
  sanitizeAdminNextPath,
} from '../admin-redirect';
import { resolveAppBaseUrl } from '../app-url';

describe('admin redirect sanitization', () => {
  it('preserves valid relative /admin paths and query parameters', () => {
    expect(sanitizeAdminNextPath('/admin')).toBe('/admin');
    expect(sanitizeAdminNextPath('/admin/tickets?status=open')).toBe(
      '/admin/tickets?status=open'
    );
    expect(sanitizeAdminNextPath('/admin/finance?month=2026-12&branchId=b1')).toBe(
      '/admin/finance?month=2026-12&branchId=b1'
    );
  });

  it('rejects open redirects, non-admin routes, traversal, and login loops', () => {
    expect(sanitizeAdminNextPath(undefined)).toBe('/admin');
    expect(sanitizeAdminNextPath('')).toBe('/admin');
    expect(sanitizeAdminNextPath('//evil.com/admin')).toBe('/admin');
    expect(sanitizeAdminNextPath('https://evil.com/admin')).toBe('/admin');
    expect(sanitizeAdminNextPath('/maid')).toBe('/admin');
    expect(sanitizeAdminNextPath('/admin-evil')).toBe('/admin');
    expect(sanitizeAdminNextPath('/admin/../../maid')).toBe('/admin');
    expect(sanitizeAdminNextPath('/admin\\@evil.com')).toBe('/admin');
    expect(sanitizeAdminNextPath('/admin/login?next=/admin')).toBe('/admin');
  });

  it('builds login redirect URL cleanly', () => {
    expect(buildAdminLoginRedirectUrl('/admin')).toBe('/admin/login');
    expect(buildAdminLoginRedirectUrl('/admin/tickets?status=open')).toBe(
      '/admin/login?next=%2Fadmin%2Ftickets%3Fstatus%3Dopen'
    );
    expect(buildAdminLoginRedirectUrl('https://evil.com')).toBe('/admin/login');
  });
});

describe('resolveAppBaseUrl', () => {
  it('prefers explicit NEXT_PUBLIC_APP_URL and strips trailing slashes', () => {
    expect(
      resolveAppBaseUrl({
        envUrl: 'https://ops.miralabs.co///',
        forwardedHost: 'preview.vercel.app',
      })
    ).toBe('https://ops.miralabs.co');
  });

  it('derives preview/custom host from x-forwarded-host and x-forwarded-proto', () => {
    expect(
      resolveAppBaseUrl({
        envUrl: '',
        forwardedHost: 'miralabs-preview-123.vercel.app, proxy.internal',
        forwardedProto: 'https, http',
      })
    ).toBe('https://miralabs-preview-123.vercel.app');
  });

  it('defaults to http for localhost host headers and https for remote hosts', () => {
    expect(resolveAppBaseUrl({ host: 'localhost:3000' })).toBe('http://localhost:3000');
    expect(resolveAppBaseUrl({ host: 'laundry.example.com' })).toBe(
      'https://laundry.example.com'
    );
  });

  it('falls back to http://localhost:3000 when no env or headers are provided', () => {
    expect(resolveAppBaseUrl({})).toBe('http://localhost:3000');
  });
});
