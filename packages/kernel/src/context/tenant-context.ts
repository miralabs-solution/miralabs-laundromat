export type OrgRole = 'owner' | 'manager' | 'maid' | 'technician';

export interface TenantContext {
  readonly orgId: string;
  readonly userId: string;
  readonly role: OrgRole;
  readonly branchId?: string;
}
