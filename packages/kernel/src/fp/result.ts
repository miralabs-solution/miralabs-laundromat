import type { AppError } from '../errors/app-error.js';

export interface ResultBase<T, E> {
  isOk(): this is Ok<T, E>;
  isErr(): this is Err<T, E>;
  map<U>(fn: (value: T) => U): Result<U, E>;
  mapErr<F>(fn: (error: E) => F): Result<T, F>;
  unwrap(): T;
  unwrapOr(fallback: T): T;
}

export class Ok<T, E = AppError> implements ResultBase<T, E> {
  public readonly ok = true as const;

  constructor(public readonly value: T) {}

  isOk(): this is Ok<T, E> {
    return true;
  }

  isErr(): this is Err<T, E> {
    return false;
  }

  map<U>(fn: (value: T) => U): Result<U, E> {
    return new Ok(fn(this.value));
  }

  mapErr<F>(_fn: (error: E) => F): Result<T, F> {
    return new Ok(this.value);
  }

  unwrap(): T {
    return this.value;
  }

  unwrapOr(_fallback: T): T {
    return this.value;
  }
}

export class Err<T, E = AppError> implements ResultBase<T, E> {
  public readonly ok = false as const;

  constructor(public readonly error: E) {}

  isOk(): this is Ok<T, E> {
    return false;
  }

  isErr(): this is Err<T, E> {
    return true;
  }

  map<U>(_fn: (value: T) => U): Result<U, E> {
    return new Err(this.error);
  }

  mapErr<F>(fn: (error: E) => F): Result<T, F> {
    return new Err(fn(this.error));
  }

  unwrap(): T {
    throw this.error;
  }

  unwrapOr(fallback: T): T {
    return fallback;
  }
}

export type Result<T, E = AppError> = Ok<T, E> | Err<T, E>;

export function ok<T, E = AppError>(value: T): Result<T, E> {
  return new Ok<T, E>(value);
}

export function err<T = never, E = AppError>(error: E): Result<T, E> {
  return new Err<T, E>(error);
}
