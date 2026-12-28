import { and, eq } from 'drizzle-orm';
import {
  branchAssignments,
  branches,
  createScopedRepo,
  orgMemberships,
  organizations,
  userIdentities,
  users,
  type DbClient,
} from '@laundro/db';
import {
  ConflictError,
  ExternalProviderError,
  NotFoundError,
  type OrgRole,
} from '@laundro/kernel';
import type {
  Branch,
  BranchAssignment,
  OrgMembership,
  OrgRepositoryPort,
  Organization,
  TeamMemberSummary,
} from '../domain/org.types.js';

function translatePgError(error: unknown, fallbackMessage: string): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (code === '23505') {
    throw new ConflictError('A record with the same unique value already exists.', error);
  }
  if (code === '23503') {
    throw new NotFoundError('Referenced record does not exist.', error);
  }

  console.error('[mod-org][db]', fallbackMessage, error);
  throw new ExternalProviderError(fallbackMessage, error, { provider: 'postgres' });
}

export class DrizzleOrgRepository implements OrgRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async createOrganizationWithOwner(params: {
    userId: string;
    orgName: string;
    planTier: string;
    ownerDisplayName: string;
    ownerPhone: string;
    ownerEmail?: string;
  }): Promise<{ organization: Organization; membership: OrgMembership }> {
    try {
      return await this.db.transaction(async (tx) => {
        await tx
          .insert(users)
          .values({
            id: params.userId,
            displayName: params.ownerDisplayName,
            phone: params.ownerPhone,
            email: params.ownerEmail ?? null,
          })
          .onConflictDoUpdate({
            target: users.id,
            set: {
              displayName: params.ownerDisplayName,
              phone: params.ownerPhone,
              ...(params.ownerEmail ? { email: params.ownerEmail } : {}),
              updatedAt: new Date(),
            },
          });

        const [organization] = await tx
          .insert(organizations)
          .values({
            name: params.orgName,
            planTier: params.planTier,
          })
          .returning();

        if (!organization) {
          throw new ExternalProviderError('Failed to insert organization record.');
        }

        const [membership] = await tx
          .insert(orgMemberships)
          .values({
            orgId: organization.id,
            userId: params.userId,
            role: 'owner',
          })
          .returning();

        if (!membership) {
          throw new ExternalProviderError('Failed to insert owner membership record.');
        }

        return { organization, membership };
      });
    } catch (error) {
      translatePgError(error, 'Failed to create organization and owner membership.');
    }
  }

  async findOrganizationById(orgId: string): Promise<Organization | null> {
    try {
      const [row] = await this.db
        .select()
        .from(organizations)
        .where(eq(organizations.id, orgId))
        .limit(1);
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to query organization.');
    }
  }

  async listBranches(orgId: string): Promise<Branch[]> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      return await repo.findMany(branches);
    } catch (error) {
      translatePgError(error, 'Failed to list branches.');
    }
  }

  async findBranchById(orgId: string, branchId: string): Promise<Branch | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const row = await repo.findFirst(branches, eq(branches.id, branchId));
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to find branch.');
    }
  }

  async createBranch(
    orgId: string,
    data: {
      name: string;
      description: string | null;
      photoKey: string | null;
      address: string | null;
      lat: string;
      lng: string;
      checkinRadiusMeters: number;
      checkinQrToken: string;
      telegramChatId: string | null;
    }
  ): Promise<Branch> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(branches, data);
      if (!created) {
        throw new ExternalProviderError('Failed to create branch record.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create branch.');
    }
  }

  async updateBranch(
    orgId: string,
    branchId: string,
    data: Partial<{
      name: string;
      description: string | null;
      photoKey: string | null;
      address: string | null;
      lat: string;
      lng: string;
      checkinRadiusMeters: number;
      checkinQrToken: string;
      telegramChatId: string | null;
      isActive: boolean;
    }>
  ): Promise<Branch | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        branches,
        {
          ...data,
          updatedAt: new Date(),
        },
        eq(branches.id, branchId)
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to update branch.');
    }
  }

  async listMemberships(orgId: string): Promise<OrgMembership[]> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      return await repo.findMany(orgMemberships);
    } catch (error) {
      translatePgError(error, 'Failed to list memberships.');
    }
  }

  async upsertMembership(
    orgId: string,
    userId: string,
    role: OrgRole
  ): Promise<OrgMembership> {
    try {
      const [row] = await this.db
        .insert(orgMemberships)
        .values({ orgId, userId, role })
        .onConflictDoUpdate({
          target: [orgMemberships.orgId, orgMemberships.userId],
          set: { role, updatedAt: new Date() },
        })
        .returning();

      if (!row) {
        throw new ExternalProviderError('Failed to upsert org membership.');
      }
      return row;
    } catch (error) {
      translatePgError(error, 'Failed to upsert organization membership.');
    }
  }

  async removeMembership(orgId: string, userId: string): Promise<boolean> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const deleted = await repo.delete(orgMemberships, eq(orgMemberships.userId, userId));
      return deleted.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to delete organization membership.');
    }
  }

  async listBranchAssignments(orgId: string, branchId?: string): Promise<BranchAssignment[]> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      return await repo.findMany(
        branchAssignments,
        branchId ? eq(branchAssignments.branchId, branchId) : undefined
      );
    } catch (error) {
      translatePgError(error, 'Failed to list branch assignments.');
    }
  }

  async assignUserToBranch(
    orgId: string,
    branchId: string,
    userId: string
  ): Promise<BranchAssignment> {
    try {
      const [row] = await this.db
        .insert(branchAssignments)
        .values({ orgId, branchId, userId })
        .onConflictDoUpdate({
          target: [branchAssignments.branchId, branchAssignments.userId],
          set: { updatedAt: new Date() },
        })
        .returning();

      if (!row) {
        throw new ExternalProviderError('Failed to assign user to branch.');
      }
      return row;
    } catch (error) {
      translatePgError(error, 'Failed to assign user to branch.');
    }
  }

  async unassignUserFromBranch(
    orgId: string,
    branchId: string,
    userId: string
  ): Promise<boolean> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const deleted = await repo.delete(
        branchAssignments,
        and(eq(branchAssignments.branchId, branchId), eq(branchAssignments.userId, userId))!
      );
      return deleted.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to remove branch assignment.');
    }
  }

  async listTeamMembers(orgId: string): Promise<TeamMemberSummary[]> {
    try {
      const [memberRows, assignmentRows] = await Promise.all([
        this.db
          .select({
            userId: users.id,
            displayName: users.displayName,
            phone: users.phone,
            email: users.email,
            role: orgMemberships.role,
            isActive: users.isActive,
          })
          .from(orgMemberships)
          .innerJoin(users, eq(orgMemberships.userId, users.id))
          .where(eq(orgMemberships.orgId, orgId)),
        createScopedRepo(this.db, orgId).findMany(branchAssignments),
      ]);

      const branchMap = new Map<string, string[]>();
      for (const a of assignmentRows) {
        const list = branchMap.get(a.userId) ?? [];
        list.push(a.branchId);
        branchMap.set(a.userId, list);
      }

      return memberRows.map((m) => ({
        userId: m.userId,
        displayName: m.displayName,
        phone: m.phone,
        email: m.email,
        role: m.role,
        isActive: m.isActive,
        branchIds: branchMap.get(m.userId) ?? [],
      }));
    } catch (error) {
      translatePgError(error, 'Failed to list team members.');
    }
  }

  async findMemberRoleInOrg(orgId: string, userId: string): Promise<OrgRole | null> {
    try {
      const [row] = await this.db
        .select({ role: orgMemberships.role })
        .from(orgMemberships)
        .where(and(eq(orgMemberships.orgId, orgId), eq(orgMemberships.userId, userId)))
        .limit(1);
      return row?.role ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up organization membership.');
    }
  }

  async findActiveMemberSession(
    orgId: string,
    userId: string
  ): Promise<{ userId: string; orgId: string; role: OrgRole; isActive: boolean } | null> {
    try {
      const [row] = await this.db
        .select({
          userId: users.id,
          orgId: orgMemberships.orgId,
          role: orgMemberships.role,
          isActive: users.isActive,
        })
        .from(orgMemberships)
        .innerJoin(users, eq(orgMemberships.userId, users.id))
        .where(and(eq(orgMemberships.orgId, orgId), eq(orgMemberships.userId, userId)))
        .limit(1);
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to verify active member session.');
    }
  }

  async findUserActiveStatus(userId: string): Promise<boolean | null> {
    try {
      const [row] = await this.db
        .select({ isActive: users.isActive })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      return row ? row.isActive : null;
    } catch (error) {
      translatePgError(error, 'Failed to look up user active status.');
    }
  }

  async setUserActiveStatus(
    orgId: string,
    userId: string,
    isActive: boolean
  ): Promise<boolean> {
    try {
      const role = await this.findMemberRoleInOrg(orgId, userId);
      if (!role) return false;
      const updated = await this.db
        .update(users)
        .set({ isActive, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning({ id: users.id });
      return updated.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to update staff active status.');
    }
  }

  async updateUserPinHash(
    orgId: string,
    userId: string,
    pinHash: string
  ): Promise<boolean> {
    try {
      const role = await this.findMemberRoleInOrg(orgId, userId);
      if (!role) return false;
      const updated = await this.db
        .update(users)
        .set({ pinHash, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning({ id: users.id });
      return updated.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to update staff PIN.');
    }
  }

  async registerMaidUser(params: {
    orgId: string;
    branchId: string;
    displayName: string;
    phone: string;
    pinHash: string;
  }): Promise<{ userId: string; orgId: string; branchId: string; role: OrgRole }> {
    try {
      return await this.db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            displayName: params.displayName,
            phone: params.phone,
            pinHash: params.pinHash,
            isActive: true,
          })
          .onConflictDoUpdate({
            target: users.phone,
            set: {
              displayName: params.displayName,
              pinHash: params.pinHash,
              isActive: true,
              updatedAt: new Date(),
            },
          })
          .returning();

        if (!user) {
          throw new ExternalProviderError('Failed to upsert maid user record.');
        }

        await tx
          .insert(userIdentities)
          .values({
            userId: user.id,
            provider: 'phone',
            providerUserId: params.phone,
          })
          .onConflictDoUpdate({
            target: [userIdentities.provider, userIdentities.providerUserId],
            set: {
              userId: user.id,
              updatedAt: new Date(),
            },
          });

        const [membership] = await tx
          .insert(orgMemberships)
          .values({
            orgId: params.orgId,
            userId: user.id,
            role: 'maid',
          })
          .onConflictDoUpdate({
            target: [orgMemberships.orgId, orgMemberships.userId],
            set: { updatedAt: new Date() },
          })
          .returning();

        await tx
          .insert(branchAssignments)
          .values({
            orgId: params.orgId,
            branchId: params.branchId,
            userId: user.id,
          })
          .onConflictDoUpdate({
            target: [branchAssignments.branchId, branchAssignments.userId],
            set: { updatedAt: new Date() },
          });

        return {
          userId: user.id,
          orgId: params.orgId,
          branchId: params.branchId,
          role: membership?.role ?? 'maid',
        };
      });
    } catch (error) {
      translatePgError(error, 'Failed to register maid account.');
    }
  }

  async findMaidCredentialsByPhone(phone: string): Promise<{
    userId: string;
    displayName: string;
    pinHash: string | null;
    isActive: boolean;
    orgId: string;
    role: OrgRole;
    branchId?: string;
  } | null> {
    try {
      const [row] = await this.db
        .select({
          userId: users.id,
          displayName: users.displayName,
          pinHash: users.pinHash,
          isActive: users.isActive,
          orgId: orgMemberships.orgId,
          role: orgMemberships.role,
        })
        .from(users)
        .innerJoin(orgMemberships, eq(orgMemberships.userId, users.id))
        .where(
          and(
            eq(users.phone, phone),
            eq(orgMemberships.role, 'maid'),
            eq(users.isActive, true)
          )
        )
        .limit(1);

      if (!row) {
        return null;
      }

      const [assignment] = await this.db
        .select({ branchId: branchAssignments.branchId })
        .from(branchAssignments)
        .where(
          and(
            eq(branchAssignments.orgId, row.orgId),
            eq(branchAssignments.userId, row.userId)
          )
        )
        .limit(1);

      return {
        ...row,
        ...(assignment?.branchId ? { branchId: assignment.branchId } : {}),
      };
    } catch (error) {
      translatePgError(error, 'Failed to look up maid credentials.');
    }
  }
}
