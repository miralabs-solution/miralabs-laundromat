import { ForbiddenError } from '@laundro/kernel';

interface AttemptRecord {
  failedCount: number;
  windowStartMs: number;
  lockedUntilMs: number | null;
}

export interface PinRateLimiterConfig {
  maxAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
}

export class PinRateLimiter {
  private readonly attempts = new Map<string, AttemptRecord>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;

  constructor(config: PinRateLimiterConfig = {}) {
    this.maxAttempts = config.maxAttempts ?? 5;
    this.windowMs = config.windowMs ?? 15 * 60 * 1000;
    this.lockoutMs = config.lockoutMs ?? 15 * 60 * 1000;
  }

  assertAllowed(key: string, nowMs = Date.now()): void {
    const rec = this.attempts.get(key);
    if (!rec) return;

    if (rec.lockedUntilMs && nowMs < rec.lockedUntilMs) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((rec.lockedUntilMs - nowMs) / 60_000)
      );
      throw new ForbiddenError(
        `Too many failed PIN attempts. Please try again in ${remainingMinutes} minute(s).`
      );
    }

    if (nowMs - rec.windowStartMs > this.windowMs) {
      this.attempts.delete(key);
    }
  }

  recordFailure(key: string, nowMs = Date.now()): void {
    const existing = this.attempts.get(key);
    if (!existing || nowMs - existing.windowStartMs > this.windowMs) {
      this.attempts.set(key, {
        failedCount: 1,
        windowStartMs: nowMs,
        lockedUntilMs: null,
      });
      return;
    }

    const nextCount = existing.failedCount + 1;
    const lockedUntilMs =
      nextCount >= this.maxAttempts ? nowMs + this.lockoutMs : null;

    this.attempts.set(key, {
      failedCount: nextCount,
      windowStartMs: existing.windowStartMs,
      lockedUntilMs,
    });
  }

  recordSuccess(key: string): void {
    this.attempts.delete(key);
  }
}
