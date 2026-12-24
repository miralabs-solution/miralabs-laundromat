import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  AppError,
  ConflictError,
  ExternalProviderError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  isAppError,
  type OrgRole,
  type TenantContext,
} from '@laundro/kernel';
import type {
  AuthPort,
  IdentityProvider,
  OwnerSignInParams,
  OwnerSignUpParams,
  SyncTenantClaimsParams,
} from '@laundro/ports';
import { randomBytes } from 'node:crypto';

export interface SupabaseAuthAdapterConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  client?: SupabaseClient;
}

const VALID_ROLES = new Set<OrgRole>(['owner', 'manager', 'maid', 'technician']);

function translateAuthError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }

  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message)
        : fallbackMessage;

  if (status === 401 || /invalid.*credentials|invalid.*token|jwt|expired|unauthorized/i.test(message)) {
    return new UnauthorizedError(message || fallbackMessage, error);
  }
  if (status === 403 || /forbidden|permission/i.test(message)) {
    return new ForbiddenError(message || fallbackMessage, error);
  }
  if (status === 404 || /not found/i.test(message)) {
    return new NotFoundError(message || fallbackMessage, error);
  }
  if (status === 409 || /already registered|already exists|duplicate/i.test(message)) {
    return new ConflictError(message || fallbackMessage, error);
  }
  if (status === 400 || status === 422) {
    return new ValidationError(message || fallbackMessage, error);
  }

  return new ExternalProviderError(fallbackMessage, error, { provider: 'supabase-auth' });
}

function extractTenantContext(user: {
  id: string;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}): TenantContext | null {
  const appMeta = user.app_metadata ?? {};
  const userMeta = user.user_metadata ?? {};
  const orgId = typeof appMeta.org_id === 'string' && appMeta.org_id.trim()
    ? appMeta.org_id.trim()
    : typeof userMeta.org_id === 'string' && userMeta.org_id.trim()
      ? userMeta.org_id.trim()
      : '';

  if (!orgId) {
    return null;
  }

  const rawRole = String(appMeta.role ?? userMeta.role ?? 'maid') as OrgRole;
  const role: OrgRole = VALID_ROLES.has(rawRole) ? rawRole : 'maid';
  const rawBranchId = appMeta.branch_id ?? userMeta.branch_id;
  const branchId = typeof rawBranchId === 'string' && rawBranchId.trim() ? rawBranchId.trim() : undefined;

  return {
    orgId,
    userId: user.id,
    role,
    ...(branchId ? { branchId } : {}),
  };
}

export class SupabaseAuthAdapter implements AuthPort {
  private readonly client: SupabaseClient;

  constructor(config: SupabaseAuthAdapterConfig) {
    if (!config.client && (!config.supabaseUrl || !config.serviceRoleKey)) {
      throw new ValidationError(
        'SupabaseAuthAdapter requires supabaseUrl and serviceRoleKey.'
      );
    }
    this.client =
      config.client ??
      createClient(config.supabaseUrl, config.serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
  }

  async getAuthenticatedUser(token: string): Promise<{
    userId: string;
    email?: string;
    displayName?: string;
    phone?: string;
    tenant: TenantContext | null;
  } | null> {
    if (!token.trim()) {
      return null;
    }

    try {
      const { data, error } = await this.client.auth.getUser(token);
      if (error) {
        if (error.status === 401 || /invalid|expired|jwt/i.test(error.message)) {
          return null;
        }
        throw translateAuthError(error, 'Failed to verify Supabase session token.');
      }

      const user = data.user;
      if (!user) {
        return null;
      }

      const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const displayName =
        typeof userMeta.display_name === 'string' ? userMeta.display_name : undefined;
      const phone =
        typeof user.phone === 'string' && user.phone
          ? user.phone
          : typeof userMeta.phone === 'string'
            ? userMeta.phone
            : undefined;

      return {
        userId: user.id,
        ...(user.email ? { email: user.email } : {}),
        ...(displayName ? { displayName } : {}),
        ...(phone ? { phone } : {}),
        tenant: extractTenantContext(user),
      };
    } catch (error) {
      throw translateAuthError(error, 'Failed to resolve authenticated user from Supabase Auth.');
    }
  }

  async getSessionUser(token: string): Promise<TenantContext | null> {
    const authUser = await this.getAuthenticatedUser(token);
    if (!authUser) {
      return null;
    }
    return authUser.tenant;
  }

  async signUpOwner(
    params: OwnerSignUpParams
  ): Promise<{ userId: string; sessionToken: string | null }> {
    const email = params.email.trim().toLowerCase();
    if (!email || !params.password || params.password.length < 8) {
      throw new ValidationError('Valid email and password (min 8 characters) are required.');
    }
    if (!params.displayName.trim() || !params.phone.trim()) {
      throw new ValidationError('Display name and phone number are required.');
    }

    try {
      const { data: created, error: createError } = await this.client.auth.admin.createUser({
        email,
        password: params.password,
        email_confirm: true,
        user_metadata: {
          display_name: params.displayName.trim(),
          phone: params.phone.trim(),
        },
        app_metadata: {
          role: 'owner',
        },
      });

      if (createError || !created.user) {
        throw translateAuthError(
          createError ?? new Error('User creation failed'),
          'Failed to register owner account.'
        );
      }

      const { data: signedIn, error: signInError } = await this.client.auth.signInWithPassword({
        email,
        password: params.password,
      });

      if (signInError) {
        return {
          userId: created.user.id,
          sessionToken: null,
        };
      }

      return {
        userId: created.user.id,
        sessionToken: signedIn.session?.access_token ?? null,
      };
    } catch (error) {
      throw translateAuthError(error, 'Failed to sign up owner account.');
    }
  }

  async signInOwner(
    params: OwnerSignInParams
  ): Promise<{ sessionToken: string; userId: string; context: TenantContext | null }> {
    const email = params.email.trim().toLowerCase();
    if (!email || !params.password) {
      throw new ValidationError('Email and password are required.');
    }

    try {
      const { data, error } = await this.client.auth.signInWithPassword({
        email,
        password: params.password,
      });

      if (error || !data.session || !data.user) {
        throw new UnauthorizedError('Invalid email or password.', error);
      }

      return {
        sessionToken: data.session.access_token,
        userId: data.user.id,
        context: extractTenantContext(data.user),
      };
    } catch (error) {
      throw translateAuthError(error, 'Failed to sign in owner.');
    }
  }

  async syncUserTenantClaims(params: SyncTenantClaimsParams): Promise<void> {
    if (!params.userId.trim() || !params.orgId.trim()) {
      throw new ValidationError('userId and orgId are required to sync tenant claims.');
    }

    try {
      const { data: existing, error: fetchError } =
        await this.client.auth.admin.getUserById(params.userId);
      if (fetchError || !existing.user) {
        throw translateAuthError(
          fetchError ?? new NotFoundError('User not found'),
          'Failed to fetch user before syncing tenant claims.'
        );
      }

      const { error: updateError } = await this.client.auth.admin.updateUserById(params.userId, {
        app_metadata: {
          ...existing.user.app_metadata,
          org_id: params.orgId,
          role: params.role,
          ...(params.branchId ? { branch_id: params.branchId } : {}),
        },
      });

      if (updateError) {
        throw translateAuthError(updateError, 'Failed to update user tenant claims.');
      }
    } catch (error) {
      throw translateAuthError(error, 'Failed to sync tenant claims.');
    }
  }

  async createMaidInvite(
    ctx: TenantContext,
    params: { phone: string; branchId: string; displayName: string }
  ): Promise<{ inviteToken: string; expiresAt: Date }> {
    if (ctx.role !== 'owner' && ctx.role !== 'manager') {
      throw new ForbiddenError('Only owners and managers can create maid invites.');
    }
    if (!params.phone.trim() || !params.branchId.trim() || !params.displayName.trim()) {
      throw new ValidationError('phone, branchId, and displayName are required for maid invite.');
    }

    try {
      const inviteToken = randomBytes(24).toString('base64url');
      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

      const { error } = await this.client.auth.admin.createUser({
        phone: params.phone,
        phone_confirm: false,
        user_metadata: {
          display_name: params.displayName,
          invite_token: inviteToken,
          invite_expires_at: expiresAt.toISOString(),
        },
        app_metadata: {
          org_id: ctx.orgId,
          branch_id: params.branchId,
          role: 'maid',
        },
      });

      if (error) {
        throw translateAuthError(error, 'Failed to create maid invite in Supabase Auth.');
      }

      return { inviteToken, expiresAt };
    } catch (error) {
      throw translateAuthError(error, 'Failed to create maid invite.');
    }
  }

  async verifyMaidPin(
    phone: string,
    pin: string
  ): Promise<{ sessionToken: string; context: TenantContext }> {
    if (!phone.trim() || !/^\d{4,6}$/.test(pin)) {
      throw new ValidationError('Valid phone number and 4-6 digit PIN are required.');
    }

    try {
      const { data, error } = await this.client.auth.signInWithPassword({
        phone,
        password: pin,
      });

      if (error || !data.session || !data.user) {
        throw new UnauthorizedError('Invalid phone number or PIN.', error);
      }

      const context = extractTenantContext(data.user);
      if (!context) {
        throw new ForbiddenError('Maid account is missing organization assignment.');
      }

      return {
        sessionToken: data.session.access_token,
        context,
      };
    } catch (error) {
      throw translateAuthError(error, 'Failed to verify maid PIN.');
    }
  }

  async linkIdentity(
    userId: string,
    provider: IdentityProvider,
    providerUserId: string
  ): Promise<void> {
    if (!userId.trim() || !providerUserId.trim()) {
      throw new ValidationError('userId and providerUserId are required to link identity.');
    }

    try {
      const { data: existing, error: fetchError } =
        await this.client.auth.admin.getUserById(userId);
      if (fetchError || !existing.user) {
        throw translateAuthError(
          fetchError ?? new NotFoundError('User not found'),
          'Failed to fetch user for identity linking.'
        );
      }

      const currentIdentities =
        (existing.user.app_metadata?.linked_identities as Record<string, string> | undefined) ??
        {};

      const { error: updateError } = await this.client.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...existing.user.app_metadata,
          linked_identities: {
            ...currentIdentities,
            [provider]: providerUserId,
          },
        },
      });

      if (updateError) {
        throw translateAuthError(updateError, 'Failed to link identity in Supabase Auth.');
      }
    } catch (error) {
      throw translateAuthError(error, 'Failed to link external identity.');
    }
  }
}
