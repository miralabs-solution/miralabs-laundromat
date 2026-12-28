import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  container,
  createContainer,
  getContainer,
  resetContainer,
  type ContainerEnv,
} from '../container';

const TEST_ENV: ContainerEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://postgres:postgres@127.0.0.1:54322/postgres',
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key-1234567890',
  SESSION_SECRET: 'test-session-secret-1234567890',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
};

const REQUIRED_ORG_METHODS = [
  'getMemberSessionStatus',
  'getUserActiveStatus',
  'createOrganization',
  'getOrganization',
  'listBranches',
  'getBranchById',
  'createBranch',
  'updateBranch',
  'regenerateBranchQrToken',
  'listTeamMembers',
  'assignUserToBranch',
  'unassignUserFromBranch',
  'setStaffActiveStatus',
  'resetStaffPin',
  'createMaidInvite',
  'inspectMaidInvite',
  'registerMaidFromInvite',
  'authenticateMaidByPin',
] as const;

const REQUIRED_OPS_METHODS = [
  'listMyBranches',
  'resolveBranchByCheckinToken',
  'listTodayAttendance',
  'getShiftDetails',
  'listChecklistTemplates',
  'createChecklistTemplate',
  'updateChecklistTemplate',
  'deleteChecklistTemplate',
  'getActiveShift',
  'checkIn',
  'checkOut',
  'submitShiftReport',
  'uploadOpsPhoto',
] as const;

const REQUIRED_ASSET_METHODS = [
  'listAssets',
  'getAssetById',
  'createAsset',
  'updateAsset',
  'regenerateAssetQrToken',
  'deleteAsset',
  'resolveAssetByQrToken',
  'createTicket',
  'listTickets',
  'getTicketById',
  'updateTicketStatus',
  'resolveTicket',
  'uploadTicketPhoto',
] as const;

const REQUIRED_FINANCE_METHODS = [
  'listTransactions',
  'createTransaction',
  'updateTransaction',
  'getMonthlySummary',
  'uploadReceiptPhoto',
] as const;

const REQUIRED_DOCS_METHODS = [
  'listDocuments',
  'listExpiringDocuments',
  'uploadDocumentFile',
  'createDocument',
  'getDocumentSignedUrl',
  'deleteDocument',
] as const;

const REQUIRED_AUTH_METHODS = [
  'getAuthenticatedUser',
  'getSessionUser',
  'signInOwner',
  'signUpOwner',
  'syncUserTenantClaims',
] as const;

describe('apps/web container wiring', () => {
  const originalEnv: Partial<Record<string, string | undefined>> = {};
  const managedKeys = [
    'DATABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SESSION_SECRET',
    'NEXT_PUBLIC_APP_URL',
  ];

  beforeEach(() => {
    for (const key of managedKeys) {
      originalEnv[key] = process.env[key];
      process.env[key] = TEST_ENV[key];
    }
    resetContainer();
  });

  afterEach(() => {
    resetContainer();
    for (const key of managedKeys) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  it('wires every method required across org, ops, asset, finance, docs, and auth modules', () => {
    const wired = createContainer(TEST_ENV);

    for (const method of REQUIRED_ORG_METHODS) {
      expect(typeof wired.org[method], `container.org.${method}`).toBe('function');
    }
    for (const method of REQUIRED_OPS_METHODS) {
      expect(typeof wired.ops[method], `container.ops.${method}`).toBe('function');
    }
    for (const method of REQUIRED_ASSET_METHODS) {
      expect(typeof wired.asset[method], `container.asset.${method}`).toBe('function');
    }
    for (const method of REQUIRED_FINANCE_METHODS) {
      expect(typeof wired.finance[method], `container.finance.${method}`).toBe('function');
    }
    for (const method of REQUIRED_DOCS_METHODS) {
      expect(typeof wired.docs[method], `container.docs.${method}`).toBe('function');
    }
    for (const method of REQUIRED_AUTH_METHODS) {
      expect(typeof wired.auth[method], `container.auth.${method}`).toBe('function');
    }

    expect(typeof wired.scopedStorage).toBe('function');
    expect(typeof wired.scopedRepo).toBe('function');
    expect(wired.sessionSecret).toBe(TEST_ENV.SESSION_SECRET);
  });

  it('satisfies every container.<module>.<method> call site in session.ts and actions.ts', () => {
    const webRoot = path.resolve(import.meta.dirname, '../..');
    const filesToScan = [
      path.join(webRoot, 'lib/session.ts'),
      path.join(webRoot, 'app/(admin)/admin/actions.ts'),
      path.join(webRoot, 'app/(maid)/maid/actions.ts'),
    ];

    const callPattern = /container\.(org|ops|asset|finance|docs|auth)\.([A-Za-z0-9_]+)/g;
    const discovered = new Set<string>();

    for (const filePath of filesToScan) {
      const source = readFileSync(filePath, 'utf8');
      for (const match of source.matchAll(callPattern)) {
        const modName = match[1] as 'org' | 'ops' | 'asset' | 'finance' | 'docs' | 'auth';
        const methodName = match[2]!;
        discovered.add(`${modName}.${methodName}`);
        const mod = container[modName] as Record<string, unknown>;
        expect(
          typeof mod[methodName],
          `container.${modName}.${methodName} referenced in ${path.basename(filePath)}`
        ).toBe('function');
      }
    }

    expect(discovered.has('org.getMemberSessionStatus')).toBe(true);
    expect(discovered.has('org.getUserActiveStatus')).toBe(true);
    expect(discovered.has('org.setStaffActiveStatus')).toBe(true);
    expect(discovered.has('org.resetStaffPin')).toBe(true);
    expect(discovered.has('ops.getShiftDetails')).toBe(true);
  });

  it('ignores stale legacy globalThis.appContainer singletons from pre-HMR reloads', () => {
    const globalRef = globalThis as unknown as {
      appContainer?: Record<string, unknown>;
    };
    globalRef.appContainer = {
      org: {},
      ops: {},
    };

    expect(typeof container.org.getMemberSessionStatus).toBe('function');
    expect(typeof container.org.getUserActiveStatus).toBe('function');
    expect(typeof container.org.setStaffActiveStatus).toBe('function');
    expect(typeof container.org.resetStaffPin).toBe('function');
    expect(typeof container.ops.getShiftDetails).toBe('function');
  });

  it('rebuilds module bindings after reload while reusing the shared DB client pool', () => {
    const first = getContainer(TEST_ENV);
    resetContainer();
    const second = getContainer(TEST_ENV);

    expect(second).not.toBe(first);
    expect(second.org).not.toBe(first.org);
    expect(second.db).toBe(first.db);
  });

  it('invalidates production global cache when factory references or env change', () => {
    const prodEnv: ContainerEnv = { ...TEST_ENV, NODE_ENV: 'production' };
    const first = getContainer(prodEnv);
    const same = getContainer(prodEnv);
    expect(same).toBe(first);

    // Simulate a stale cached production entry with mismatched factory reference
    const globalRef = globalThis as unknown as {
      __laundroProdContainer?: {
        container: unknown;
        envSignature: string;
        factories: readonly unknown[];
      };
    };
    if (globalRef.__laundroProdContainer) {
      globalRef.__laundroProdContainer = {
        ...globalRef.__laundroProdContainer,
        factories: [() => ({})],
      };
    }

    const rebuilt = getContainer(prodEnv);
    expect(rebuilt).not.toBe(first);
    expect(typeof rebuilt.org.getMemberSessionStatus).toBe('function');
    expect(rebuilt.db).toBe(first.db);
  });
});
