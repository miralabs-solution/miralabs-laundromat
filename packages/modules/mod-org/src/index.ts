import type { DbClient } from '@laundro/db';
import type { AuthPort, StoragePort } from '@laundro/ports';
import { createOrgUseCases, type OrgModule } from './application/org.use-cases.js';
import { DrizzleOrgRepository } from './infrastructure/drizzle-org.repo.js';
import {
  hashPin,
  signInviteToken,
  verifyInviteToken,
  verifyPinHash,
} from './infrastructure/maid-crypto.js';

export type {
  AssignBranchInput,
  AuthenticateMaidPinInput,
  Branch,
  BranchAssignment,
  CreateBranchInput,
  CreateMaidInviteInput,
  CreateOrganizationInput,
  MaidInviteTokenPayload,
  OrgMembership,
  Organization,
  RegisterMaidFromInviteInput,
  ResetStaffPinInput,
  SetStaffActiveStatusInput,
  TeamMemberSummary,
  UpdateBranchInput,
  UpsertMembershipInput,
} from './domain/org.types.js';
export {
  assignBranchSchema,
  buildBranchPhotoStorageKey,
  authenticateMaidPinSchema,
  createBranchSchema,
  createMaidInviteInputSchema,
  createOrganizationSchema,
  registerMaidFromInviteSchema,
  resetStaffPinSchema,
  setStaffActiveStatusSchema,
  updateBranchSchema,
  upsertMembershipSchema,
} from './domain/org.types.js';
export type { OrgModule };

export interface CreateOrgModuleDeps {
  db: DbClient;
  auth?: AuthPort;
  storage?: StoragePort;
  inviteSecret: string;
}

export function createOrgModule({
  db,
  auth,
  storage,
  inviteSecret,
}: CreateOrgModuleDeps): OrgModule {
  const repo = new DrizzleOrgRepository(db);
  return createOrgUseCases({
    repo,
    storage,
    auth,
    maidCrypto: {
      hashPin,
      verifyPinHash,
      signInviteToken: (payload) => signInviteToken(payload, inviteSecret),
      verifyInviteToken: (token) => verifyInviteToken(token, inviteSecret),
    },
  });
}
