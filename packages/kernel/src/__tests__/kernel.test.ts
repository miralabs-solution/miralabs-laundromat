import { describe, expect, it } from 'vitest';
import {
  AppError,
  ExternalProviderError,
  NotFoundError,
  err,
  isAppError,
  ok,
} from '../index.js';

describe('@laundro/kernel', () => {
  it('creates semantic AppError subclasses with preserved cause and code', () => {
    const cause = new Error('raw pg error');
    const providerErr = new ExternalProviderError('DB unreachable', cause, {
      provider: 'supabase',
    });

    expect(isAppError(providerErr)).toBe(true);
    expect(providerErr).toBeInstanceOf(AppError);
    expect(providerErr.code).toBe('EXTERNAL_PROVIDER_ERROR');
    expect(providerErr.cause).toBe(cause);
    expect(providerErr.details).toEqual({ provider: 'supabase' });
  });

  it('supports ok and err Result<T, E> flows', () => {
    const success = ok(4200).map((satang) => satang / 100);
    expect(success.isOk()).toBe(true);
    expect(success.isErr()).toBe(false);
    expect(success.unwrap()).toBe(42);

    const failure = err<number>(new NotFoundError('Branch not found'));
    expect(failure.isErr()).toBe(true);
    expect(failure.unwrapOr(0)).toBe(0);
    if (failure.isErr()) {
      expect(failure.error.code).toBe('NOT_FOUND');
    }
  });
});
