import { describe, expect, it, vi } from 'vitest';
import { ok, type OrgRole } from '@laundro/kernel';
import {
  resolveAuthenticatedUserWithDeps,
  signMaidSessionToken,
  verifyMaidSessionToken,
  type SessionValidationDeps,
} from '../session-core';

const SECRET = 'unit-test-session-secret-32-chars!!';
const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BRANCH_ID = '33333333-3333-4333-8333-333333333333';

function createDeps(overrides: Partial<SessionValidationDeps> = {}): SessionValidationDeps {
  return {
    sessionSecret: SECRET,
    getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue(null),
    getMemberSessionStatus: vi.fn().mockResolvedValue(
      ok({
        userId: USER_ID,
        orgId: ORG_ID,
        role: 'maid' as OrgRole,
        isActive: true,
      })
    ),
    getUserActiveStatus: vi.fn().mockResolvedValue(ok(true)),
    ...overrides,
  };
}

describe('S1: verifyMaidSessionToken strict role enforcement', () => {
  it('accepts a validly signed maid_v1 token with role "maid"', () => {
    const token = signMaidSessionToken(
      {
        orgId: ORG_ID,
        userId: USER_ID,
        role: 'maid',
        branchId: BRANCH_ID,
        displayName: 'Nok',
        exp: Date.now() + 60_000,
      },
      SECRET
    );

    const parsed = verifyMaidSessionToken(token, SECRET);
    expect(parsed).not.toBeNull();
    expect(parsed?.role).toBe('maid');
    expect(parsed?.userId).toBe(USER_ID);
    expect(parsed?.orgId).toBe(ORG_ID);
  });

  it.each<OrgRole>(['owner', 'manager', 'technician'])(
    'rejects a validly signed maid_v1 token whose payload has role "%s"',
    (role) => {
      const forgedToken = signMaidSessionToken(
        {
          orgId: ORG_ID,
          userId: USER_ID,
          role,
          exp: Date.now() + 60_000,
        },
        SECRET
      );

      expect(verifyMaidSessionToken(forgedToken, SECRET)).toBeNull();
    }
  );

  it('rejects expired or tampered maid_v1 tokens', () => {
    const expired = signMaidSessionToken(
      { orgId: ORG_ID, userId: USER_ID, role: 'maid', exp: Date.now() - 1000 },
      SECRET
    );
    expect(verifyMaidSessionToken(expired, SECRET)).toBeNull();

    const valid = signMaidSessionToken(
      { orgId: ORG_ID, userId: USER_ID, role: 'maid', exp: Date.now() + 60_000 },
      SECRET
    );
    expect(verifyMaidSessionToken(`${valid}x`, SECRET)).toBeNull();
  });
});

describe('S2: active status and membership re-validation on every session', () => {
  it('accepts active maid_v1 session with active maid membership', async () => {
    const token = signMaidSessionToken(
      {
        orgId: ORG_ID,
        userId: USER_ID,
        role: 'maid',
        branchId: BRANCH_ID,
        displayName: 'Nok',
        exp: Date.now() + 60_000,
      },
      SECRET
    );
    const deps = createDeps();

    const authUser = await resolveAuthenticatedUserWithDeps(token, deps);
    expect(authUser).toEqual({
      userId: USER_ID,
      displayName: 'Nok',
      tenant: {
        orgId: ORG_ID,
        userId: USER_ID,
        role: 'maid',
        branchId: BRANCH_ID,
      },
    });
    expect(deps.getMemberSessionStatus).toHaveBeenCalledWith(ORG_ID, USER_ID);
  });

  it('rejects maid_v1 session immediately when user is deactivated (isActive: false)', async () => {
    const token = signMaidSessionToken(
      {
        orgId: ORG_ID,
        userId: USER_ID,
        role: 'maid',
        exp: Date.now() + 60_000,
      },
      SECRET
    );
    const deps = createDeps({
      getMemberSessionStatus: vi.fn().mockResolvedValue(
        ok({
          userId: USER_ID,
          orgId: ORG_ID,
          role: 'maid',
          isActive: false,
        })
      ),
    });

    const authUser = await resolveAuthenticatedUserWithDeps(token, deps);
    expect(authUser).toBeNull();
  });

  it('rejects maid_v1 session when org membership is missing or role is no longer maid', async () => {
    const token = signMaidSessionToken(
      {
        orgId: ORG_ID,
        userId: USER_ID,
        role: 'maid',
        exp: Date.now() + 60_000,
      },
      SECRET
    );

    const missingDeps = createDeps({
      getMemberSessionStatus: vi.fn().mockResolvedValue(ok(null)),
    });
    expect(await resolveAuthenticatedUserWithDeps(token, missingDeps)).toBeNull();

    const changedRoleDeps = createDeps({
      getMemberSessionStatus: vi.fn().mockResolvedValue(
        ok({ userId: USER_ID, orgId: ORG_ID, role: 'manager', isActive: true })
      ),
    });
    expect(await resolveAuthenticatedUserWithDeps(token, changedRoleDeps)).toBeNull();
  });

  it('accepts active Supabase Auth session with active org membership', async () => {
    const deps = createDeps({
      getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue({
        userId: USER_ID,
        email: 'manager@miralabs.co',
        displayName: 'Manager A',
        tenant: { orgId: ORG_ID, userId: USER_ID, role: 'manager' },
      }),
      getMemberSessionStatus: vi.fn().mockResolvedValue(
        ok({
          userId: USER_ID,
          orgId: ORG_ID,
          role: 'manager',
          isActive: true,
        })
      ),
    });

    const authUser = await resolveAuthenticatedUserWithDeps('supabase-jwt-token', deps);
    expect(authUser?.userId).toBe(USER_ID);
    expect(authUser?.tenant?.role).toBe('manager');
    expect(deps.getMemberSessionStatus).toHaveBeenCalledWith(ORG_ID, USER_ID);
  });

  it('rejects Supabase Auth session immediately when user is deactivated (isActive: false)', async () => {
    const deps = createDeps({
      getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue({
        userId: USER_ID,
        email: 'manager@miralabs.co',
        tenant: { orgId: ORG_ID, userId: USER_ID, role: 'manager' },
      }),
      getMemberSessionStatus: vi.fn().mockResolvedValue(
        ok({
          userId: USER_ID,
          orgId: ORG_ID,
          role: 'manager',
          isActive: false,
        })
      ),
    });

    const authUser = await resolveAuthenticatedUserWithDeps('supabase-jwt-token', deps);
    expect(authUser).toBeNull();
  });

  it('rejects Supabase Auth session when org membership has been removed', async () => {
    const deps = createDeps({
      getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue({
        userId: USER_ID,
        email: 'tech@miralabs.co',
        tenant: { orgId: ORG_ID, userId: USER_ID, role: 'technician' },
      }),
      getMemberSessionStatus: vi.fn().mockResolvedValue(ok(null)),
    });

    const authUser = await resolveAuthenticatedUserWithDeps('supabase-jwt-token', deps);
    expect(authUser).toBeNull();
  });

  it('allows newly signed-up owner without org yet when user is not deactivated, rejects if deactivated', async () => {
    const onboardingUser = {
      userId: USER_ID,
      email: 'new-owner@miralabs.co',
      tenant: null,
    };

    const allowedDeps = createDeps({
      getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue(onboardingUser),
      getUserActiveStatus: vi.fn().mockResolvedValue(ok(null)),
    });
    expect(await resolveAuthenticatedUserWithDeps('supabase-jwt-new', allowedDeps)).toEqual(
      onboardingUser
    );

    const deactivatedDeps = createDeps({
      getSupabaseAuthenticatedUser: vi.fn().mockResolvedValue(onboardingUser),
      getUserActiveStatus: vi.fn().mockResolvedValue(ok(false)),
    });
    expect(
      await resolveAuthenticatedUserWithDeps('supabase-jwt-deactivated', deactivatedDeps)
    ).toBeNull();
  });
});
