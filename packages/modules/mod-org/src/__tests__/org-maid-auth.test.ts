import { describe, expect, it } from 'vitest';
import { AppError } from '@laundro/kernel';
import {
  hashPin,
  signInviteToken,
  verifyInviteToken,
  verifyPinHash,
} from '../infrastructure/maid-crypto.js';

describe('@laundro/mod-org maid crypto', () => {
  it('hashes and verifies 4-6 digit PINs using scrypt', () => {
    const hash = hashPin('4829');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(verifyPinHash('4829', hash)).toBe(true);
    expect(verifyPinHash('9999', hash)).toBe(false);
    expect(verifyPinHash('12', hash)).toBe(false);
  });

  it('signs and verifies invite tokens and rejects tampering or expiry', () => {
    const secret = 'test-signing-secret-123';
    const token = signInviteToken(
      {
        orgId: 'org-1',
        branchId: 'branch-1',
        displayName: 'Nok',
        exp: Date.now() + 60_000,
      },
      secret
    );

    const verified = verifyInviteToken(token, secret);
    expect(verified.orgId).toBe('org-1');
    expect(verified.branchId).toBe('branch-1');

    expect(() => verifyInviteToken(`${token}tampered`, secret)).toThrow(AppError);

    const expiredToken = signInviteToken(
      {
        orgId: 'org-1',
        branchId: 'branch-1',
        exp: Date.now() - 1_000,
      },
      secret
    );
    expect(() => verifyInviteToken(expiredToken, secret)).toThrow(AppError);
  });

  it('locks out after 5 consecutive failed PIN attempts and resets on success', async () => {
    const { PinRateLimiter } = await import('../domain/pin-rate-limiter.js');
    const limiter = new PinRateLimiter({ maxAttempts: 5, windowMs: 60_000, lockoutMs: 60_000 });
    const phone = '0891234567';
    const t0 = 1_000_000;

    for (let i = 0; i < 5; i++) {
      limiter.assertAllowed(phone, t0 + i * 1000);
      limiter.recordFailure(phone, t0 + i * 1000);
    }

    expect(() => limiter.assertAllowed(phone, t0 + 10_000)).toThrow(AppError);

    limiter.recordSuccess(phone);
    expect(() => limiter.assertAllowed(phone, t0 + 11_000)).not.toThrow();
  });
});
