import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ForbiddenError,
  UnauthorizedError,
  type OrgRole,
  type TenantContext,
} from '@laundro/kernel';
import { container } from './container';
import { buildAdminLoginRedirectUrl } from './admin-redirect';
import { buildMaidLoginRedirectUrl } from './maid-redirect';

export const SESSION_COOKIE_NAME = 'laundro_session';
const MAID_TOKEN_PREFIX = 'maid_v1.';
const MAID_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days persistent PWA session

interface MaidSessionPayload {
  orgId: string;
  userId: string;
  role: OrgRole;
  branchId?: string;
  displayName?: string;
  exp: number;
}

function signMaidSessionToken(payload: MaidSessionPayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${MAID_TOKEN_PREFIX}${encoded}.${sig}`;
}

function verifyMaidSessionToken(token: string, secret: string): MaidSessionPayload | null {
  if (!token.startsWith(MAID_TOKEN_PREFIX)) {
    return null;
  }
  const rest = token.slice(MAID_TOKEN_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return null;
  }

  const expectedSig = createHmac('sha256', secret).update(encoded).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MaidSessionPayload;
    if (!parsed.orgId || !parsed.userId || !parsed.role || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function setSessionCookie(token: string, maxAgeSeconds = 60 * 60 * 24 * 7): Promise<void> {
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
  const token = signMaidSessionToken(
    {
      orgId: context.orgId,
      userId: context.userId,
      role: context.role,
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

export async function resolveAuthenticatedUser() {
  const token = await getSessionToken();
  if (!token) {
    return null;
  }

  if (token.startsWith(MAID_TOKEN_PREFIX)) {
    const maid = verifyMaidSessionToken(token, container.sessionSecret);
    if (!maid) {
      return null;
    }
    return {
      userId: maid.userId,
      ...(maid.displayName ? { displayName: maid.displayName } : {}),
      tenant: {
        orgId: maid.orgId,
        userId: maid.userId,
        role: maid.role,
        ...(maid.branchId ? { branchId: maid.branchId } : {}),
      } satisfies TenantContext,
    };
  }

  return container.auth.getAuthenticatedUser(token);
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
