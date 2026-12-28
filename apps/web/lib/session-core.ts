import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AppError, OrgRole, Result, TenantContext } from '@laundro/kernel';

export const MAID_TOKEN_PREFIX = 'maid_v1.';

export interface MaidSessionPayload {
  orgId: string;
  userId: string;
  role: OrgRole;
  branchId?: string;
  displayName?: string;
  exp: number;
}

export interface AuthenticatedSessionUser {
  userId: string;
  email?: string;
  displayName?: string;
  phone?: string;
  tenant: TenantContext | null;
}

export interface MemberSessionStatus {
  userId: string;
  orgId: string;
  role: OrgRole;
  isActive: boolean;
}

export interface SessionValidationDeps {
  sessionSecret: string;
  getSupabaseAuthenticatedUser(token: string): Promise<AuthenticatedSessionUser | null>;
  getMemberSessionStatus(
    orgId: string,
    userId: string
  ): Promise<Result<MemberSessionStatus | null, AppError>>;
  getUserActiveStatus(userId: string): Promise<Result<boolean | null, AppError>>;
}

export function signMaidSessionToken(payload: MaidSessionPayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${MAID_TOKEN_PREFIX}${encoded}.${sig}`;
}

export function verifyMaidSessionToken(
  token: string,
  secret: string
): MaidSessionPayload | null {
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
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as MaidSessionPayload;
    if (
      !parsed.orgId ||
      !parsed.userId ||
      parsed.role !== 'maid' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveAuthenticatedUserWithDeps(
  token: string | null,
  deps: SessionValidationDeps
): Promise<AuthenticatedSessionUser | null> {
  if (!token) {
    return null;
  }

  if (token.startsWith(MAID_TOKEN_PREFIX)) {
    const maid = verifyMaidSessionToken(token, deps.sessionSecret);
    if (!maid) {
      return null;
    }

    const statusResult = await deps.getMemberSessionStatus(maid.orgId, maid.userId);
    if (
      statusResult.isErr() ||
      !statusResult.value ||
      !statusResult.value.isActive ||
      statusResult.value.role !== 'maid'
    ) {
      return null;
    }

    return {
      userId: maid.userId,
      ...(maid.displayName ? { displayName: maid.displayName } : {}),
      tenant: {
        orgId: maid.orgId,
        userId: maid.userId,
        role: 'maid',
        ...(maid.branchId ? { branchId: maid.branchId } : {}),
      } satisfies TenantContext,
    };
  }

  const authUser = await deps.getSupabaseAuthenticatedUser(token);
  if (!authUser) {
    return null;
  }

  if (authUser.tenant) {
    const statusResult = await deps.getMemberSessionStatus(
      authUser.tenant.orgId,
      authUser.userId
    );
    if (statusResult.isErr() || !statusResult.value || !statusResult.value.isActive) {
      return null;
    }
    return {
      ...authUser,
      tenant: {
        ...authUser.tenant,
        role: statusResult.value.role,
      },
    };
  }

  const activeResult = await deps.getUserActiveStatus(authUser.userId);
  if (activeResult.isErr() || activeResult.value === false) {
    return null;
  }

  return authUser;
}
