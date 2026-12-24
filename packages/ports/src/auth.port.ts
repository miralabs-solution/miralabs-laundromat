import type { OrgRole, TenantContext } from '@laundro/kernel';

export type IdentityProvider = 'line' | 'google' | 'phone';

export interface OwnerSignUpParams {
  email: string;
  password: string;
  displayName: string;
  phone: string;
}

export interface OwnerSignInParams {
  email: string;
  password: string;
}

export interface SyncTenantClaimsParams {
  userId: string;
  orgId: string;
  role: OrgRole;
  branchId?: string;
}

export interface AuthPort {
  getSessionUser(token: string): Promise<TenantContext | null>;
  getAuthenticatedUser(
    token: string
  ): Promise<{ userId: string; email?: string; displayName?: string; phone?: string; tenant: TenantContext | null } | null>;
  signUpOwner(
    params: OwnerSignUpParams
  ): Promise<{ userId: string; sessionToken: string | null }>;
  signInOwner(
    params: OwnerSignInParams
  ): Promise<{ sessionToken: string; userId: string; context: TenantContext | null }>;
  syncUserTenantClaims(params: SyncTenantClaimsParams): Promise<void>;
  createMaidInvite(
    ctx: TenantContext,
    params: { phone: string; branchId: string; displayName: string }
  ): Promise<{ inviteToken: string; expiresAt: Date }>;
  verifyMaidPin(
    phone: string,
    pin: string
  ): Promise<{ sessionToken: string; context: TenantContext }>;
  linkIdentity(
    userId: string,
    provider: IdentityProvider,
    providerUserId: string
  ): Promise<void>;
}
