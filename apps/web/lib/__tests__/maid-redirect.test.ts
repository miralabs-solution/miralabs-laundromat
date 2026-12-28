import { describe, expect, it } from 'vitest';
import {
  buildCheckInRequiredRedirectUrl,
  buildMaidLoginRedirectUrl,
  sanitizeMaidNextPath,
} from '../maid-redirect';

describe('maid deep-link redirect sanitization', () => {
  it('preserves valid relative /maid paths and query strings', () => {
    expect(sanitizeMaidNextPath('/maid')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid?token=abc-123')).toBe('/maid?token=abc-123');
    expect(sanitizeMaidNextPath('/maid/report?token=asset-xyz')).toBe(
      '/maid/report?token=asset-xyz'
    );
    expect(sanitizeMaidNextPath('/maid/checklist')).toBe('/maid/checklist');
  });

  it('rejects open redirects, protocol-relative URLs, traversal, and non-maid routes', () => {
    expect(sanitizeMaidNextPath(undefined)).toBe('/maid');
    expect(sanitizeMaidNextPath('')).toBe('/maid');
    expect(sanitizeMaidNextPath('//evil.com/maid')).toBe('/maid');
    expect(sanitizeMaidNextPath('https://evil.com/maid')).toBe('/maid');
    expect(sanitizeMaidNextPath('/admin/dashboard')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid-evil')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid/../../admin')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid\\@evil.com')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid/login?next=/maid')).toBe('/maid');
    expect(sanitizeMaidNextPath('/maid/join?token=abc')).toBe('/maid');
  });

  it('builds login redirect URL preserving valid next target', () => {
    expect(buildMaidLoginRedirectUrl('/maid')).toBe('/maid/login');
    expect(buildMaidLoginRedirectUrl('/maid/report?token=qr-1')).toBe(
      '/maid/login?next=%2Fmaid%2Freport%3Ftoken%3Dqr-1'
    );
    expect(buildMaidLoginRedirectUrl('https://evil.com')).toBe('/maid/login');
  });

  it('builds check-in required redirect URL preserving valid next target', () => {
    expect(buildCheckInRequiredRedirectUrl('/maid/report?token=qr-1')).toBe(
      '/maid?notice=checkin_required&next=%2Fmaid%2Freport%3Ftoken%3Dqr-1'
    );
    expect(buildCheckInRequiredRedirectUrl('/maid')).toBe(
      '/maid?notice=checkin_required'
    );
  });
});
