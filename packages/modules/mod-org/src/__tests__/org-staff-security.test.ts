import { describe, expect, it, vi } from 'vitest';
import type { OrgRole, TenantContext } from '@laundro/kernel';
import { createOrgUseCases } from '../application/org.use-cases.js';
import type { MaidCryptoPort, OrgRepositoryPort } from '../domain/org.types.js';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const BRANCH_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_ID = '33333333-3333-4333-8333-333333333333';
const MANAGER_A_ID = '44444444-4444-4444-8444-444444444444';
const MANAGER_B_ID = '55555555-5555-4555-8555-555555555555';
const TECH_ID = '66666666-6666-4666-8666-666666666666';
const MAID_ID = '77777777-7777-4777-8777-777777777777';

const ROLE_BY_USER: Record<string, OrgRole> = {
  [OWNER_ID]: 'owner',
  [MANAGER_A_ID]: 'manager',
  [MANAGER_B_ID]: 'manager',
  [TECH_ID]: 'technician',
  [MAID_ID]: 'maid',
};

function makeCtx(userId: string, role: OrgRole): TenantContext {
  return { orgId: ORG_ID, userId, role };
}

function createMockRepo(overrides: Partial<OrgRepositoryPort> = {}): OrgRepositoryPort {
  return {
    createOrganizationWithOwner: vi.fn(),
    findOrganizationById: vi.fn(),
    listBranches: vi.fn(),
    findBranchById: vi.fn().mockResolvedValue({
      id: BRANCH_ID,
      orgId: ORG_ID,
      name: 'Branch A',
      address: null,
      lat: '13.7367170',
      lng: '100.5231860',
      checkinRadiusMeters: 100,
      checkinQrToken: 'qr-1',
      telegramChatId: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    createBranch: vi.fn(),
    updateBranch: vi.fn(),
    listMemberships: vi.fn(),
    listTeamMembers: vi.fn(),
    findMemberRoleInOrg: vi.fn(async (_orgId, userId) => ROLE_BY_USER[userId] ?? null),
    findActiveMemberSession: vi.fn(),
    findUserActiveStatus: vi.fn(),
    setUserActiveStatus: vi.fn().mockResolvedValue(true),
    updateUserPinHash: vi.fn().mockResolvedValue(true),
    upsertMembership: vi.fn(),
    removeMembership: vi.fn(),
    listBranchAssignments: vi.fn(),
    assignUserToBranch: vi.fn().mockResolvedValue({
      id: '88888888-8888-4888-8888-888888888888',
      orgId: ORG_ID,
      branchId: BRANCH_ID,
      userId: MAID_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    unassignUserFromBranch: vi.fn().mockResolvedValue(true),
    registerMaidUser: vi.fn(),
    findMaidCredentialsByPhone: vi.fn(),
    ...overrides,
  };
}

function createMockMaidCrypto(): MaidCryptoPort {
  return {
    hashPin: vi.fn((pin: string) => `scrypt$salt$${pin}`),
    verifyPinHash: vi.fn((pin: string, hash: string | null | undefined) => hash === `scrypt$salt$${pin}`),
    signInviteToken: vi.fn(() => 'signed-invite-token'),
    verifyInviteToken: vi.fn(),
  };
}

describe('S1: staff management privilege boundaries', () => {
  describe('resetStaffPin', () => {
    it('rejects owner, manager, and technician targets with ForbiddenError even when called by owner', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo, maidCrypto: createMockMaidCrypto() });
      const ownerCtx = makeCtx(OWNER_ID, 'owner');

      for (const targetId of [OWNER_ID, MANAGER_A_ID, TECH_ID]) {
        const result = await org.resetStaffPin(ownerCtx, { userId: targetId, pin: '4829' });
        expect(result.isErr()).toBe(true);
        if (result.isErr()) {
          expect(result.error.code).toBe('FORBIDDEN');
        }
      }

      expect(repo.updateUserPinHash).not.toHaveBeenCalled();
    });

    it('rejects manager resetting another manager PIN with ForbiddenError', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo, maidCrypto: createMockMaidCrypto() });
      const managerCtx = makeCtx(MANAGER_A_ID, 'manager');

      const result = await org.resetStaffPin(managerCtx, { userId: MANAGER_B_ID, pin: '1234' });
      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.code).toBe('FORBIDDEN');
      }
      expect(repo.updateUserPinHash).not.toHaveBeenCalled();
    });

    it('allows owner or manager to reset PIN for maid accounts', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo, maidCrypto: createMockMaidCrypto() });

      const ownerRes = await org.resetStaffPin(makeCtx(OWNER_ID, 'owner'), {
        userId: MAID_ID,
        pin: '4829',
      });
      expect(ownerRes.isOk()).toBe(true);

      const managerRes = await org.resetStaffPin(makeCtx(MANAGER_A_ID, 'manager'), {
        userId: MAID_ID,
        pin: '654321',
      });
      expect(managerRes.isOk()).toBe(true);
      expect(repo.updateUserPinHash).toHaveBeenCalledTimes(2);
    });
  });

  describe('setStaffActiveStatus', () => {
    it('rejects manager deactivating or reactivating peer manager or owner with ForbiddenError', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo });
      const managerCtx = makeCtx(MANAGER_A_ID, 'manager');

      const peerRes = await org.setStaffActiveStatus(managerCtx, {
        userId: MANAGER_B_ID,
        isActive: false,
      });
      expect(peerRes.isErr()).toBe(true);
      if (peerRes.isErr()) {
        expect(peerRes.error.code).toBe('FORBIDDEN');
      }

      const ownerRes = await org.setStaffActiveStatus(managerCtx, {
        userId: OWNER_ID,
        isActive: false,
      });
      expect(ownerRes.isErr()).toBe(true);
      if (ownerRes.isErr()) {
        expect(ownerRes.error.code).toBe('FORBIDDEN');
      }

      expect(repo.setUserActiveStatus).not.toHaveBeenCalled();
    });

    it('allows manager to deactivate maid and technician accounts', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo });
      const managerCtx = makeCtx(MANAGER_A_ID, 'manager');

      const maidRes = await org.setStaffActiveStatus(managerCtx, {
        userId: MAID_ID,
        isActive: false,
      });
      expect(maidRes.isOk()).toBe(true);

      const techRes = await org.setStaffActiveStatus(managerCtx, {
        userId: TECH_ID,
        isActive: false,
      });
      expect(techRes.isOk()).toBe(true);
      expect(repo.setUserActiveStatus).toHaveBeenCalledTimes(2);
    });

    it('allows owner to deactivate and reactivate manager accounts', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo });
      const ownerCtx = makeCtx(OWNER_ID, 'owner');

      const deactivateRes = await org.setStaffActiveStatus(ownerCtx, {
        userId: MANAGER_A_ID,
        isActive: false,
      });
      expect(deactivateRes.isOk()).toBe(true);

      const reactivateRes = await org.setStaffActiveStatus(ownerCtx, {
        userId: MANAGER_A_ID,
        isActive: true,
      });
      expect(reactivateRes.isOk()).toBe(true);
      expect(repo.setUserActiveStatus).toHaveBeenCalledTimes(2);
    });
  });

  describe('branch assignment role hierarchy', () => {
    it('prevents manager from assigning or unassigning branches for peer manager or owner', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo });
      const managerCtx = makeCtx(MANAGER_A_ID, 'manager');

      const assignPeer = await org.assignUserToBranch(managerCtx, {
        branchId: BRANCH_ID,
        userId: MANAGER_B_ID,
      });
      expect(assignPeer.isErr()).toBe(true);
      if (assignPeer.isErr()) expect(assignPeer.error.code).toBe('FORBIDDEN');

      const unassignPeer = await org.unassignUserFromBranch(managerCtx, BRANCH_ID, MANAGER_B_ID);
      expect(unassignPeer.isErr()).toBe(true);
      if (unassignPeer.isErr()) expect(unassignPeer.error.code).toBe('FORBIDDEN');

      const assignOwner = await org.assignUserToBranch(managerCtx, {
        branchId: BRANCH_ID,
        userId: OWNER_ID,
      });
      expect(assignOwner.isErr()).toBe(true);
      if (assignOwner.isErr()) expect(assignOwner.error.code).toBe('FORBIDDEN');

      expect(repo.assignUserToBranch).not.toHaveBeenCalled();
      expect(repo.unassignUserFromBranch).not.toHaveBeenCalled();
    });

    it('allows owner to manage manager branch assignments', async () => {
      const repo = createMockRepo();
      const org = createOrgUseCases({ repo });
      const ownerCtx = makeCtx(OWNER_ID, 'owner');

      const res = await org.assignUserToBranch(ownerCtx, {
        branchId: BRANCH_ID,
        userId: MANAGER_A_ID,
      });
      expect(res.isOk()).toBe(true);
    });
  });

  describe('authenticateMaidByPin defense-in-depth', () => {
    it('rejects non-maid credentials even if returned by repository', async () => {
      const repo = createMockRepo({
        findMaidCredentialsByPhone: vi.fn().mockResolvedValue({
          userId: MANAGER_A_ID,
          displayName: 'Manager A',
          pinHash: 'scrypt$salt$4829',
          isActive: true,
          orgId: ORG_ID,
          role: 'manager',
        }),
      });
      const org = createOrgUseCases({ repo, maidCrypto: createMockMaidCrypto() });

      const result = await org.authenticateMaidByPin({
        phone: '0891234567',
        pin: '4829',
      });
      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.code).toBe('UNAUTHORIZED');
      }
    });
  });
});
