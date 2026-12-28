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

  it('accepts valid RFC host[:port] values including subdomains, custom ports, and IPv6 localhost', () => {
    expect(resolveAppBaseUrl({ host: 'laundromat-ops.vercel.app' })).toBe(
      'https://laundromat-ops.vercel.app'
    );
    expect(resolveAppBaseUrl({ host: 'localhost:3000' })).toBe('http://localhost:3000');
    expect(resolveAppBaseUrl({ host: 'sub.domain.co.th:8443' })).toBe(
      'https://sub.domain.co.th:8443'
    );
    expect(resolveAppBaseUrl({ host: '[::1]:3000' })).toBe('http://[::1]:3000');
  });

  it('rejects host header injection payloads and falls back to http://localhost:3000', () => {
    const adversarialHosts = [
      'evil.com/phish?x=',
      'legit.com@evil.com',
      'evil.com\r\nX-Injected: 1',
      'evil.com\nX-Injected: 1',
      'evil.com\r\n',
      'evil.com path',
      'evil.com#fragment',
      'evil.com?query=1',
      'evil.com\\@legit.com',
      'http://evil.com',
      'https://evil.com',
      'example.com:99999',
      'example.com:0',
      'example.com:abc',
      'example.com:08080',
      '-bad-host.com',
      'bad..host.com',
    ];

    for (const host of adversarialHosts) {
      expect(resolveAppBaseUrl({ forwardedHost: host })).toBe('http://localhost:3000');
      expect(resolveAppBaseUrl({ host })).toBe('http://localhost:3000');
    }

    expect(
      resolveAppBaseUrl({
        host: 'laundromat-ops.vercel.app',
        forwardedProto: 'javascript',
      })
    ).toBe('http://localhost:3000');
    expect(
      resolveAppBaseUrl({
        host: 'laundromat-ops.vercel.app',
        forwardedProto: 'https\r\nX-Test: 1',
      })
    ).toBe('http://localhost:3000');
  });
});
