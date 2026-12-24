import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { UnauthorizedError, ValidationError } from '@laundro/kernel';

export interface MaidInvitePayload {
  orgId: string;
  branchId: string;
  displayName?: string;
  phone?: string;
  exp: number;
}

export function hashPin(pin: string): string {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new ValidationError('PIN must be 4 to 6 numeric digits.');
  }
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !/^\d{4,6}$/.test(pin)) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  const derived = scryptSync(pin, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

export function signInviteToken(payload: MaidInvitePayload, secret: string): string {
  if (!secret.trim()) {
    throw new ValidationError('Invite signing secret is required.');
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `inv_v1.${encoded}.${sig}`;
}

export function verifyInviteToken(token: string, secret: string): MaidInvitePayload {
  if (!token.startsWith('inv_v1.')) {
    throw new UnauthorizedError('Invalid invite link.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new UnauthorizedError('Malformed invite link.');
  }
  const [, encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    throw new UnauthorizedError('Malformed invite link.');
  }

  const expectedSig = createHmac('sha256', secret).update(encoded).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new UnauthorizedError('Invite link signature is invalid.');
  }

  let parsed: MaidInvitePayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MaidInvitePayload;
  } catch {
    throw new UnauthorizedError('Invite link payload is corrupted.');
  }

  if (!parsed.orgId || !parsed.branchId || typeof parsed.exp !== 'number') {
    throw new UnauthorizedError('Invite link is missing required fields.');
  }

  if (Date.now() > parsed.exp) {
    throw new UnauthorizedError('Invite link has expired. Please ask your owner for a new link.');
  }

  return parsed;
}
