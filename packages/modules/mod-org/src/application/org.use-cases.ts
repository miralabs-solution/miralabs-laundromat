import {
  AppError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import {
  createTenantScopedStorage,
  type AuthPort,
  type StoragePort,
} from '@laundro/ports';
import {
  assertCanManageBranch,
  assertCanManageOrg,
  assignBranchSchema,
  authenticateMaidPinSchema,
  buildBranchPhotoStorageKey,
  createBranchSchema,
  createMaidInviteInputSchema,
  createOrganizationSchema,
  registerMaidFromInviteSchema,
  resetStaffPinSchema,
  setStaffActiveStatusSchema,
  updateBranchSchema,
  upsertMembershipSchema,
  type AssignBranchInput,
  type AuthenticateMaidPinInput,
  type Branch,
  type BranchAssignment,
  type CreateBranchInput,
  type CreateMaidInviteInput,
  type CreateOrganizationInput,
  type MaidCryptoPort,
  type MaidInviteTokenPayload,
  type OrgMembership,
  type OrgRepositoryPort,
  type Organization,
  type RegisterMaidFromInviteInput,
  type ResetStaffPinInput,
  type SetStaffActiveStatusInput,
  type TeamMemberSummary,
  type UpdateBranchInput,
  type UpsertMembershipInput,
} from '../domain/org.types.js';

import { PinRateLimiter } from '../domain/pin-rate-limiter.js';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

const MEDIA_BUCKET = 'shop-media';
const MAX_BRANCH_PHOTO_BYTES = 4 * 1024 * 1024;

function generateOpaqueQrToken(): string {
  return globalThis.crypto.randomUUID();
}

export interface OrgUseCasesDeps {
  repo: OrgRepositoryPort;
  storage?: StoragePort;
  auth?: AuthPort;
  maidCrypto?: MaidCryptoPort;
  pinRateLimiter?: PinRateLimiter;
}

export function createOrgUseCases({
  repo,
  storage,
  auth,
  maidCrypto,
  pinRateLimiter = new PinRateLimiter(),
}: OrgUseCasesDeps) {
  return {
    async createOrganization(
      userId: string,
      input: CreateOrganizationInput
    ): Promise<Result<{ organization: Organization; membership: OrgMembership }, AppError>> {
      if (!userId.trim()) {
        return err(new ValidationError('Authenticated userId is required.'));
      }

      const parsed = createOrganizationSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid organization input', parsed.error)
        );
      }

      try {
        const result = await repo.createOrganizationWithOwner({
          userId,
          orgName: parsed.data.name,
          planTier: parsed.data.planTier,
          ownerDisplayName: parsed.data.ownerDisplayName,
          ownerPhone: parsed.data.ownerPhone,
          ...(parsed.data.ownerEmail ? { ownerEmail: parsed.data.ownerEmail } : {}),
        });

        if (auth) {
          await auth.syncUserTenantClaims({
            userId,
            orgId: result.organization.id,
            role: 'owner',
          });
        }

        return ok(result);
      } catch (error) {
        return err(toAppError(error, 'Failed to create organization.'));
      }
    },

    async getOrganization(ctx: TenantContext): Promise<Result<Organization, AppError>> {
      try {
        const organization = await repo.findOrganizationById(ctx.orgId);
        if (!organization) {
          return err(new NotFoundError('Organization not found.'));
        }
        return ok(organization);
      } catch (error) {
        return err(toAppError(error, 'Failed to load organization.'));
      }
    },

    async listBranches(ctx: TenantContext): Promise<Result<Branch[], AppError>> {
      try {
        const branches = await repo.listBranches(ctx.orgId);
        return ok(branches);
      } catch (error) {
        return err(toAppError(error, 'Failed to list branches.'));
      }
    },

    async getBranchById(
      ctx: TenantContext,
      branchId: string
    ): Promise<Result<Branch, AppError>> {
      if (!branchId.trim()) {
        return err(new ValidationError('branchId is required.'));
      }
      try {
        const branch = await repo.findBranchById(ctx.orgId, branchId);
        if (!branch) {
          return err(new NotFoundError('Branch not found.'));
        }
        return ok(branch);
      } catch (error) {
        return err(toAppError(error, 'Failed to load branch.'));
      }
    },

    async createBranch(
      ctx: TenantContext,
      input: CreateBranchInput
    ): Promise<Result<Branch, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = createBranchSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid branch input', parsed.error)
        );
      }

      try {
        const branch = await repo.createBranch(ctx.orgId, {
          name: parsed.data.name,
          description: parsed.data.description?.trim() || null,
          photoKey: parsed.data.photoKey?.trim() || null,
          address: parsed.data.address ?? null,
          lat: parsed.data.lat,
          lng: parsed.data.lng,
          checkinRadiusMeters: parsed.data.checkinRadiusMeters,
          checkinQrToken: generateOpaqueQrToken(),
          telegramChatId: parsed.data.telegramChatId || null,
        });
        return ok(branch);
      } catch (error) {
        return err(toAppError(error, 'Failed to create branch.'));
      }
    },

    async updateBranch(
      ctx: TenantContext,
      branchId: string,
      input: UpdateBranchInput
    ): Promise<Result<Branch, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!branchId.trim()) {
        return err(new ValidationError('branchId is required.'));
      }

      const parsed = updateBranchSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid branch update input', parsed.error)
        );
      }

      try {
        const updated = await repo.updateBranch(ctx.orgId, branchId, {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description?.trim() || null }
            : {}),
          ...(parsed.data.photoKey !== undefined
            ? { photoKey: parsed.data.photoKey?.trim() || null }
            : {}),
          ...(parsed.data.address !== undefined ? { address: parsed.data.address ?? null } : {}),
          ...(parsed.data.lat !== undefined ? { lat: parsed.data.lat } : {}),
          ...(parsed.data.lng !== undefined ? { lng: parsed.data.lng } : {}),
          ...(parsed.data.checkinRadiusMeters !== undefined
            ? { checkinRadiusMeters: parsed.data.checkinRadiusMeters }
            : {}),
          ...(parsed.data.telegramChatId !== undefined
            ? { telegramChatId: parsed.data.telegramChatId || null }
            : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        });

        if (!updated) {
          return err(new NotFoundError('Branch not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to update branch.'));
      }
    },

    async uploadBranchPhoto(
      ctx: TenantContext,
      params: { branchId: string; buffer: Uint8Array; contentType: string }
    ): Promise<Result<{ fileKey: string }, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!storage) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'Storage is not configured.'));
      }
      if (!params.branchId.trim()) {
        return err(new ValidationError('branchId is required for branch photo upload.'));
      }
      if (params.buffer.byteLength === 0) {
        return err(new ValidationError('Uploaded photo cannot be empty.'));
      }
      if (params.buffer.byteLength > MAX_BRANCH_PHOTO_BYTES) {
        return err(new ValidationError('Branch photo size cannot exceed 4MB.'));
      }

      try {
        const branch = await repo.findBranchById(ctx.orgId, params.branchId);
        if (!branch) {
          return err(new NotFoundError('Branch not found.'));
        }

        const scopedStorage = createTenantScopedStorage(storage, ctx.orgId);
        const uploaded = await scopedStorage.upload({
          bucket: MEDIA_BUCKET,
          path: buildBranchPhotoStorageKey({
            orgId: ctx.orgId,
            branchId: params.branchId,
          }),
          buffer: params.buffer,
          contentType: 'image/webp',
        });
        return ok(uploaded);
      } catch (error) {
        return err(toAppError(error, 'Failed to upload branch photo.'));
      }
    },

    async regenerateBranchQrToken(
      ctx: TenantContext,
      branchId: string
    ): Promise<Result<Branch, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      try {
        const updated = await repo.updateBranch(ctx.orgId, branchId, {
          checkinQrToken: generateOpaqueQrToken(),
        });
        if (!updated) {
          return err(new NotFoundError('Branch not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to regenerate branch QR token.'));
      }
    },

    async listMemberships(ctx: TenantContext): Promise<Result<OrgMembership[], AppError>> {
      try {
        assertCanManageBranch(ctx);
        const memberships = await repo.listMemberships(ctx.orgId);
        return ok(memberships);
      } catch (error) {
        return err(toAppError(error, 'Failed to list organization memberships.'));
      }
    },

    async upsertMembership(
      ctx: TenantContext,
      input: UpsertMembershipInput
    ): Promise<Result<OrgMembership, AppError>> {
      try {
        assertCanManageOrg(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = upsertMembershipSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid membership input', parsed.error)
        );
      }

      try {
        const membership = await repo.upsertMembership(
          ctx.orgId,
          parsed.data.userId,
          parsed.data.role
        );
        return ok(membership);
      } catch (error) {
        return err(toAppError(error, 'Failed to save organization membership.'));
      }
    },

    async removeMembership(
      ctx: TenantContext,
      userId: string
    ): Promise<Result<{ removed: boolean }, AppError>> {
      try {
        assertCanManageOrg(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (userId === ctx.userId) {
        return err(new ValidationError('Owners cannot remove their own membership.'));
      }

      try {
        const removed = await repo.removeMembership(ctx.orgId, userId);
        if (!removed) {
          return err(new NotFoundError('Membership not found.'));
        }
        return ok({ removed: true });
      } catch (error) {
        return err(toAppError(error, 'Failed to remove organization membership.'));
      }
    },

    async listBranchAssignments(
      ctx: TenantContext,
      branchId?: string
    ): Promise<Result<BranchAssignment[], AppError>> {
      try {
        assertCanManageBranch(ctx);
        const assignments = await repo.listBranchAssignments(ctx.orgId, branchId);
        return ok(assignments);
      } catch (error) {
        return err(toAppError(error, 'Failed to list branch assignments.'));
      }
    },

    async assignUserToBranch(
      ctx: TenantContext,
      input: AssignBranchInput
    ): Promise<Result<BranchAssignment, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = assignBranchSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid branch assignment input', parsed.error)
        );
      }

      try {
        const targetRole = await repo.findMemberRoleInOrg(ctx.orgId, parsed.data.userId);
        if (!targetRole) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        if (targetRole === 'owner') {
          return err(new ForbiddenError('Owner accounts cannot be restricted to specific branches.'));
        }
        if (ctx.role !== 'owner' && targetRole === 'manager') {
          return err(new ForbiddenError('Only organization owners can manage manager accounts.'));
        }

        const branch = await repo.findBranchById(ctx.orgId, parsed.data.branchId);
        if (!branch) {
          return err(new NotFoundError('Target branch not found in organization.'));
        }

        const assignment = await repo.assignUserToBranch(
          ctx.orgId,
          parsed.data.branchId,
          parsed.data.userId
        );
        return ok(assignment);
      } catch (error) {
        return err(toAppError(error, 'Failed to assign user to branch.'));
      }
    },

    async unassignUserFromBranch(
      ctx: TenantContext,
      branchId: string,
      userId: string
    ): Promise<Result<{ removed: boolean }, AppError>> {
      try {
        assertCanManageBranch(ctx);
        const targetRole = await repo.findMemberRoleInOrg(ctx.orgId, userId);
        if (!targetRole) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        if (targetRole === 'owner') {
          return err(new ForbiddenError('Owner accounts cannot be restricted to specific branches.'));
        }
        if (ctx.role !== 'owner' && targetRole === 'manager') {
          return err(new ForbiddenError('Only organization owners can manage manager accounts.'));
        }

        const removed = await repo.unassignUserFromBranch(ctx.orgId, branchId, userId);
        if (!removed) {
          return err(new NotFoundError('Branch assignment not found.'));
        }
        return ok({ removed: true });
      } catch (error) {
        return err(toAppError(error, 'Failed to unassign user from branch.'));
      }
    },

    async listTeamMembers(
      ctx: TenantContext
    ): Promise<Result<TeamMemberSummary[], AppError>> {
      try {
        assertCanManageBranch(ctx);
        const members = await repo.listTeamMembers(ctx.orgId);
        return ok(members);
      } catch (error) {
        return err(toAppError(error, 'Failed to list team members.'));
      }
    },

    async setStaffActiveStatus(
      ctx: TenantContext,
      input: SetStaffActiveStatusInput
    ): Promise<Result<{ userId: string; isActive: boolean }, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = setStaffActiveStatusSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid staff status input',
            parsed.error
          )
        );
      }

      if (parsed.data.userId === ctx.userId) {
        return err(new ValidationError('You cannot deactivate your own account.'));
      }

      try {
        const targetRole = await repo.findMemberRoleInOrg(ctx.orgId, parsed.data.userId);
        if (!targetRole) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        if (targetRole === 'owner') {
          return err(new ForbiddenError('Owner accounts cannot be deactivated.'));
        }
        if (ctx.role !== 'owner' && targetRole === 'manager') {
          return err(new ForbiddenError('Only organization owners can manage manager accounts.'));
        }

        const updated = await repo.setUserActiveStatus(
          ctx.orgId,
          parsed.data.userId,
          parsed.data.isActive
        );
        if (!updated) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        return ok({ userId: parsed.data.userId, isActive: parsed.data.isActive });
      } catch (error) {
        return err(toAppError(error, 'Failed to update staff account status.'));
      }
    },

    async resetStaffPin(
      ctx: TenantContext,
      input: ResetStaffPinInput
    ): Promise<Result<{ userId: string }, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!maidCrypto) {
        return err(
          new AppError('EXTERNAL_PROVIDER_ERROR', 'Maid crypto service is not configured.')
        );
      }

      const parsed = resetStaffPinSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'PIN must be 4 to 6 digits',
            parsed.error
          )
        );
      }

      try {
        const targetRole = await repo.findMemberRoleInOrg(ctx.orgId, parsed.data.userId);
        if (!targetRole) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        if (targetRole !== 'maid') {
          return err(new ForbiddenError('Only maid accounts use staff PINs.'));
        }

        const pinHash = maidCrypto.hashPin(parsed.data.pin);
        const updated = await repo.updateUserPinHash(ctx.orgId, parsed.data.userId, pinHash);
        if (!updated) {
          return err(new NotFoundError('Team member not found in your organization.'));
        }
        return ok({ userId: parsed.data.userId });
      } catch (error) {
        return err(toAppError(error, 'Failed to reset staff PIN.'));
      }
    },

    async createMaidInvite(
      ctx: TenantContext,
      input: CreateMaidInviteInput
    ): Promise<Result<{ inviteToken: string; expiresAt: Date; branchName: string }, AppError>> {
      try {
        assertCanManageBranch(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!maidCrypto) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'Maid invite crypto service is not configured.'));
      }

      const parsed = createMaidInviteInputSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid invite input', parsed.error)
        );
      }

      try {
        const branch = await repo.findBranchById(ctx.orgId, parsed.data.branchId);
        if (!branch) {
          return err(new NotFoundError('Target branch not found in your organization.'));
        }

        const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
        const inviteToken = maidCrypto.signInviteToken({
          orgId: ctx.orgId,
          branchId: branch.id,
          ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
          ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
          exp: expiresAt.getTime(),
        });

        return ok({ inviteToken, expiresAt, branchName: branch.name });
      } catch (error) {
        return err(toAppError(error, 'Failed to generate maid invite link.'));
      }
    },

    async inspectMaidInvite(
      inviteToken: string
    ): Promise<Result<{ invite: MaidInviteTokenPayload; branchName: string }, AppError>> {
      if (!maidCrypto) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'Maid invite crypto service is not configured.'));
      }

      try {
        const invite = maidCrypto.verifyInviteToken(inviteToken);
        const branch = await repo.findBranchById(invite.orgId, invite.branchId);
        if (!branch) {
          return err(new NotFoundError('Invited branch no longer exists.'));
        }
        return ok({ invite, branchName: branch.name });
      } catch (error) {
        return err(toAppError(error, 'Invalid or expired invite link.'));
      }
    },

    async registerMaidFromInvite(
      input: RegisterMaidFromInviteInput
    ): Promise<Result<{ context: TenantContext; displayName: string }, AppError>> {
      if (!maidCrypto) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'Maid invite crypto service is not configured.'));
      }

      const parsed = registerMaidFromInviteSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid registration details', parsed.error)
        );
      }

      try {
        const invite = maidCrypto.verifyInviteToken(parsed.data.inviteToken);
        const branch = await repo.findBranchById(invite.orgId, invite.branchId);
        if (!branch) {
          return err(new NotFoundError('Invited branch not found.'));
        }

        const pinHash = maidCrypto.hashPin(parsed.data.pin);
        const normalizedPhone = parsed.data.phone.replace(/\s+/g, '');

        const registered = await repo.registerMaidUser({
          orgId: invite.orgId,
          branchId: invite.branchId,
          displayName: parsed.data.displayName,
          phone: normalizedPhone,
          pinHash,
        });

        return ok({
          displayName: parsed.data.displayName,
          context: {
            orgId: registered.orgId,
            userId: registered.userId,
            role: registered.role,
            branchId: registered.branchId,
          },
        });
      } catch (error) {
        return err(toAppError(error, 'Failed to register maid account.'));
      }
    },

    async authenticateMaidByPin(
      input: AuthenticateMaidPinInput
    ): Promise<Result<{ context: TenantContext; displayName: string }, AppError>> {
      if (!maidCrypto) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'Maid auth crypto service is not configured.'));
      }

      const parsed = authenticateMaidPinSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid phone or PIN', parsed.error)
        );
      }

      try {
        const normalizedPhone = parsed.data.phone.replace(/\s+/g, '');
        pinRateLimiter.assertAllowed(normalizedPhone);

        const creds = await repo.findMaidCredentialsByPhone(normalizedPhone);
        if (
          !creds ||
          creds.role !== 'maid' ||
          !maidCrypto.verifyPinHash(parsed.data.pin, creds.pinHash)
        ) {
          pinRateLimiter.recordFailure(normalizedPhone);
          return err(new UnauthorizedError('Invalid phone number or PIN.'));
        }
        if (!creds.isActive) {
          return err(new ForbiddenError('This staff account has been deactivated.'));
        }

        pinRateLimiter.recordSuccess(normalizedPhone);

        return ok({
          displayName: creds.displayName,
          context: {
            orgId: creds.orgId,
            userId: creds.userId,
            role: creds.role,
            ...(creds.branchId ? { branchId: creds.branchId } : {}),
          },
        });
      } catch (error) {
        return err(toAppError(error, 'Failed to verify maid PIN.'));
      }
    },

    async getMemberSessionStatus(
      orgId: string,
      userId: string
    ): Promise<
      Result<
        { userId: string; orgId: string; role: OrgMembership['role']; isActive: boolean } | null,
        AppError
      >
    > {
      if (!orgId.trim() || !userId.trim()) {
        return ok(null);
      }
      try {
        const status = await repo.findActiveMemberSession(orgId, userId);
        return ok(status);
      } catch (error) {
        return err(toAppError(error, 'Failed to verify member session status.'));
      }
    },

    async getUserActiveStatus(userId: string): Promise<Result<boolean | null, AppError>> {
      if (!userId.trim()) {
        return ok(null);
      }
      try {
        const isActive = await repo.findUserActiveStatus(userId);
        return ok(isActive);
      } catch (error) {
        return err(toAppError(error, 'Failed to look up user active status.'));
      }
    },
  };
}

export type OrgModule = ReturnType<typeof createOrgUseCases>;
