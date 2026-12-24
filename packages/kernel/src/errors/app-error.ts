export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'QUOTA_EXCEEDED'
  | 'EXTERNAL_PROVIDER_ERROR';

export class AppError extends Error {
  public override readonly cause?: unknown;

  constructor(
    public readonly code: ErrorCode,
    message: string,
    cause?: unknown,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.cause = cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', cause?: unknown, details?: Record<string, unknown>) {
    super('UNAUTHORIZED', message, cause, details);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', cause?: unknown, details?: Record<string, unknown>) {
    super('FORBIDDEN', message, cause, details);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', cause?: unknown, details?: Record<string, unknown>) {
    super('NOT_FOUND', message, cause, details);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', cause?: unknown, details?: Record<string, unknown>) {
    super('VALIDATION_ERROR', message, cause, details);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict', cause?: unknown, details?: Record<string, unknown>) {
    super('CONFLICT', message, cause, details);
    this.name = 'ConflictError';
  }
}

export class QuotaExceededError extends AppError {
  constructor(message = 'Quota exceeded', cause?: unknown, details?: Record<string, unknown>) {
    super('QUOTA_EXCEEDED', message, cause, details);
    this.name = 'QuotaExceededError';
  }
}

export class ExternalProviderError extends AppError {
  constructor(
    message = 'External provider error',
    cause?: unknown,
    details?: Record<string, unknown>
  ) {
    super('EXTERNAL_PROVIDER_ERROR', message, cause, details);
    this.name = 'ExternalProviderError';
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
