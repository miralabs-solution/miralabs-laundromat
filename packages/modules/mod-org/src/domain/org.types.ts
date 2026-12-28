import { z } from 'zod';
import {
  ForbiddenError,
  ValidationError,
  type OrgRole,
  type TenantContext,
} from '@laundro/kernel';

export const orgRoleSchema = z.enum(['owner', 'manager', 'maid', 'technician']);

const coordinateString = (min: number, max: number, label: string) =>
  z
    .union([z.number(), z.string()])
    .transform((val) => (typeof val === 'number' ? val : Number(val.trim())))
    .refine((num) => Number.isFinite(num) && num >= min && num <= max, {
      message: `${label} must be between ${min} and ${max}`,
    })
    .transform((num) => num.toFixed(7));

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(255),
  planTier: z.enum(['basic', 'pro']).default('basic'),
  ownerDisplayName: z.string().trim().min(1, 'Display name is required').max(150),
  ownerPhone: z.string().trim().min(6, 'Phone number is required').max(32),
  ownerEmail: z.string().trim().email().max(255).optional(),
});

export const createBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name must be at least 2 characters').max(255),
  description: z.string().trim().max(2000).optional().nullable(),
  photoKey: z.string().trim().max(500).optional().nullable(),
  address: z.string().trim().max(1000).optional().nullable(),
  lat: coordinateString(-90, 90, 'Latitude'),
  lng: coordinateString(-180, 180, 'Longitude'),
  checkinRadiusMeters: z.coerce
    .number()
    .int('Check-in radius must be an integer')
    .min(10, 'Check-in radius must be at least 10 meters')
    .max(5000, 'Check-in radius cannot exceed 5000 meters')
    .default(100),
  telegramChatId: z.string().trim().max(100).optional().nullable(),
});

export const updateBranchSchema = z.object({
  name: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  photoKey: z.string().trim().max(500).optional().nullable(),
  address: z.string().trim().max(1000).optional().nullable(),
  lat: coordinateString(-90, 90, 'Latitude').optional(),
  lng: coordinateString(-180, 180, 'Longitude').optional(),
  checkinRadiusMeters: z.coerce
    .number()
    .int()
    .min(10, 'Check-in radius must be at least 10 meters')
    .max(5000, 'Check-in radius cannot exceed 5000 meters')
    .optional(),
  telegramChatId: z.string().trim().max(100).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const upsertMembershipSchema = z.object({
  userId: z.string().uuid('Valid userId is required'),
  role: orgRoleSchema,
});

export const assignBranchSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required'),
  userId: z.string().uuid('Valid userId is required'),
});

export type CreateOrganizationInput = z.input<typeof createOrganizationSchema>;
export type CreateBranchInput = z.input<typeof createBranchSchema>;
export type UpdateBranchInput = z.input<typeof updateBranchSchema>;
export type UpsertMembershipInput = z.input<typeof upsertMembershipSchema>;
export type AssignBranchInput = z.input<typeof assignBranchSchema>;

export interface Organization {
  id: string;
  name: string;
  planTier: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Branch {
  id: string;
  orgId: string;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface OrgMembership {
  id: string;
  orgId: string;
  userId: string;
  role: OrgRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface BranchAssignment {
  id: string;
  orgId: string;
  branchId: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export function assertCanManageOrg(ctx: TenantContext): void {
  if (ctx.role !== 'owner') {
    throw new ForbiddenError('Only organization owners can perform this action.');
  }
}

/**
 * Branch storefront photos follow the shared media key template:
 * `{orgId}/{branchId}/branch/{yyyy-mm}/{uuid}.webp`
 */
export function buildBranchPhotoStorageKey(params: {
  orgId: string;
  branchId: string;
  date?: Date;
  uuid?: string;
}): string {
  const orgId = params.orgId.trim();
  const branchId = params.branchId.trim();
  if (!orgId || !branchId) {
    throw new ValidationError('orgId and branchId are required for branch photo keys.');
  }
  const now = params.date ?? new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = params.uuid ?? globalThis.crypto.randomUUID();
  return `${orgId}/${branchId}/branch/${year}-${month}/${id}.webp`;
}

export function assertCanManageBranch(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager') {
    throw new ForbiddenError('Only owners or managers can manage branches.');
  }
}

export const createMaidInviteInputSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required'),
  displayName: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(32).optional(),
});

export const registerMaidFromInviteSchema = z.object({
  inviteToken: z.string().trim().min(10, 'Invalid invite token'),
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters').max(150),
  phone: z.string().trim().min(8, 'Valid phone number is required').max(32),
  pin: z.string().trim().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export const authenticateMaidPinSchema = z.object({
  phone: z.string().trim().min(8, 'Valid phone number is required').max(32),
  pin: z.string().trim().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export const resetStaffPinSchema = z.object({
  userId: z.string().uuid('Valid userId is required'),
  pin: z.string().trim().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export const setStaffActiveStatusSchema = z.object({
  userId: z.string().uuid('Valid userId is required'),
  isActive: z.boolean(),
});

export type CreateMaidInviteInput = z.input<typeof createMaidInviteInputSchema>;
export type RegisterMaidFromInviteInput = z.input<typeof registerMaidFromInviteSchema>;
export type AuthenticateMaidPinInput = z.input<typeof authenticateMaidPinSchema>;
export type ResetStaffPinInput = z.input<typeof resetStaffPinSchema>;
export type SetStaffActiveStatusInput = z.input<typeof setStaffActiveStatusSchema>;

export interface TeamMemberSummary {
  userId: string;
  displayName: string;
  phone: string;
  email: string | null;
  role: OrgRole;
  isActive: boolean;
  branchIds: string[];
}

export interface MaidInviteTokenPayload {
  orgId: string;
  branchId: string;
  displayName?: string;
  phone?: string;
  exp: number;
}

export interface MaidCryptoPort {
  hashPin(pin: string): string;
  verifyPinHash(pin: string, storedHash: string | null | undefined): boolean;
  signInviteToken(payload: MaidInviteTokenPayload): string;
  verifyInviteToken(token: string): MaidInviteTokenPayload;
}

export interface OrgRepositoryPort {
  createOrganizationWithOwner(params: {
    userId: string;
    orgName: string;
    planTier: string;
    ownerDisplayName: string;
    ownerPhone: string;
    ownerEmail?: string;
  }): Promise<{ organization: Organization; membership: OrgMembership }>;

  findOrganizationById(orgId: string): Promise<Organization | null>;

  listBranches(orgId: string): Promise<Branch[]>;
  findBranchById(orgId: string, branchId: string): Promise<Branch | null>;
  createBranch(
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
  ): Promise<Branch>;
  updateBranch(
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
  ): Promise<Branch | null>;

  listMemberships(orgId: string): Promise<OrgMembership[]>;
  listTeamMembers(orgId: string): Promise<TeamMemberSummary[]>;
  findMemberRoleInOrg(orgId: string, userId: string): Promise<OrgRole | null>;
  findActiveMemberSession(
    orgId: string,
    userId: string
  ): Promise<{ userId: string; orgId: string; role: OrgRole; isActive: boolean } | null>;
  findUserActiveStatus(userId: string): Promise<boolean | null>;
  setUserActiveStatus(orgId: string, userId: string, isActive: boolean): Promise<boolean>;
  updateUserPinHash(orgId: string, userId: string, pinHash: string): Promise<boolean>;
  upsertMembership(orgId: string, userId: string, role: OrgRole): Promise<OrgMembership>;
  removeMembership(orgId: string, userId: string): Promise<boolean>;

  listBranchAssignments(orgId: string, branchId?: string): Promise<BranchAssignment[]>;
  assignUserToBranch(
    orgId: string,
    branchId: string,
    userId: string
  ): Promise<BranchAssignment>;
  unassignUserFromBranch(orgId: string, branchId: string, userId: string): Promise<boolean>;

  registerMaidUser(params: {
    orgId: string;
    branchId: string;
    displayName: string;
    phone: string;
    pinHash: string;
  }): Promise<{ userId: string; orgId: string; branchId: string; role: OrgRole }>;

  findMaidCredentialsByPhone(phone: string): Promise<{
    userId: string;
    displayName: string;
    pinHash: string | null;
    isActive: boolean;
    orgId: string;
    role: OrgRole;
    branchId?: string;
  } | null>;
}
