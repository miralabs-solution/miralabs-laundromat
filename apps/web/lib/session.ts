import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ForbiddenError, UnauthorizedError, type TenantContext } from '@laundro/kernel';
import { container } from './container';
import { buildAdminLoginRedirectUrl } from './admin-redirect';
import { buildMaidLoginRedirectUrl } from './maid-redirect';
import {
  resolveAuthenticatedUserWithDeps,
  signMaidSessionToken,
  verifyMaidSessionToken,
  type AuthenticatedSessionUser,
  type MaidSessionPayload,
} from './session-core';

export const SESSION_COOKIE_NAME = 'laundro_session';
const MAID_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days persistent PWA session

export { signMaidSessionToken, verifyMaidSessionToken };
export type { AuthenticatedSessionUser, MaidSessionPayload };

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function setSessionCookie(
  token: string,
  maxAgeSeconds = 60 * 60 * 24 * 7
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export async function setMaidSessionCookie(
  context: TenantContext,
  displayName?: string
): Promise<void> {
  if (context.role !== 'maid') {
    throw new ForbiddenError('Maid session cookies can only be issued for maid accounts.');
  }
  const token = signMaidSessionToken(
    {
      orgId: context.orgId,
      userId: context.userId,
      role: 'maid',
      ...(context.branchId ? { branchId: context.branchId } : {}),
      ...(displayName ? { displayName } : {}),
      exp: Date.now() + MAID_SESSION_MAX_AGE_SECONDS * 1000,
    },
    container.sessionSecret
  );
  await setSessionCookie(token, MAID_SESSION_MAX_AGE_SECONDS);
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function resolveAuthenticatedUser(): Promise<AuthenticatedSessionUser | null> {
  const token = await getSessionToken();
  return resolveAuthenticatedUserWithDeps(token, {
    sessionSecret: container.sessionSecret,
    getSupabaseAuthenticatedUser: (t) => container.auth.getAuthenticatedUser(t),
    getMemberSessionStatus: (orgId, userId) =>
      container.org.getMemberSessionStatus(orgId, userId),
    getUserActiveStatus: (userId) => container.org.getUserActiveStatus(userId),
  });
}

export async function resolveTenantContext(): Promise<TenantContext | null> {
  const authUser = await resolveAuthenticatedUser();
  return authUser?.tenant ?? null;
}

export async function requireTenantContextOrThrow(): Promise<TenantContext> {
  const ctx = await resolveTenantContext();
  if (!ctx) {
    throw new UnauthorizedError('Authentication required.');
  }
  return ctx;
}

export async function requireAdminContextOrThrow(): Promise<TenantContext> {
  const ctx = await requireTenantContextOrThrow();
  if (ctx.role === 'maid') {
    throw new ForbiddenError('Maid accounts cannot access admin operations.');
  }
  return ctx;
}

export async function requireTenantContextOrRedirect(
  nextPath?: string
): Promise<TenantContext> {
  const authUser = await resolveAuthenticatedUser();
  if (!authUser) {
    redirect(buildAdminLoginRedirectUrl(nextPath));
  }
  if (authUser.tenant?.role === 'maid') {
    redirect('/maid');
  }
  if (!authUser.tenant) {
    redirect('/admin/branches');
  }
  return authUser.tenant;
}

export async function requireMaidSessionOrRedirect(nextPath?: string): Promise<{
  tenant: TenantContext;
  displayName?: string;
}> {
  const authUser = await resolveAuthenticatedUser();
  if (!authUser || !authUser.tenant) {
    redirect(buildMaidLoginRedirectUrl(nextPath));
  }
  return {
    tenant: authUser.tenant,
    ...(authUser.displayName ? { displayName: authUser.displayName } : {}),
  };
}
