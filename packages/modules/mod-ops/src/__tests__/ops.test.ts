import { describe, expect, it, vi } from 'vitest';
import type { TenantContext } from '@laundro/kernel';
import type { StoragePort } from '@laundro/ports';
import { createOpsUseCases } from '../application/ops.use-cases.js';
import { buildMediaStorageKey, haversineDistanceMeters } from '../domain/geo.js';
import type {
  AttendanceLog,
  BranchCheckinTarget,
  OpsRepositoryPort,
} from '../domain/ops.types.js';

describe('@laundro/mod-ops domain geo & storage key', () => {
  it('computes 0 meters for identical coordinates', () => {
    expect(haversineDistanceMeters(13.736717, 100.523186, 13.736717, 100.523186)).toBe(0);
  });

  it('computes accurate Haversine distance for Bangkok coordinates (~111m per 0.001 deg lat)', () => {
    const dist = haversineDistanceMeters(13.736717, 100.523186, 13.737717, 100.523186);
    expect(dist).toBeGreaterThanOrEqual(108);
    expect(dist).toBeLessThanOrEqual(115);

    const reverse = haversineDistanceMeters(13.737717, 100.523186, 13.736717, 100.523186);
    expect(reverse).toBe(dist);
  });

  it('formats media storage keys as {orgId}/{branchId}/{module}/{yyyy-mm}/{uuid}.webp', () => {
    const key = buildMediaStorageKey({
      orgId: 'org-111',
      branchId: 'branch-222',
      module: 'ops',
      date: new Date('2026-12-24T00:00:00.000Z'),
      uuid: 'abc-123',
    });
    expect(key).toBe('org-111/branch-222/ops/2026-12/abc-123.webp');
  });
});

describe('@laundro/mod-ops tenant scoping & geofence check-in', () => {
  const orgAContext: TenantContext = {
    orgId: 'org-a',
    userId: 'maid-1',
    role: 'maid',
    branchId: 'branch-a1',
  };

  const orgBContext: TenantContext = {
    orgId: 'org-b',
    userId: 'maid-2',
    role: 'maid',
    branchId: 'branch-b1',
  };

  const branchA: BranchCheckinTarget = {
    id: 'branch-a1',
    orgId: 'org-a',
    name: 'Sukhumvit 71',
    lat: '13.7367170',
    lng: '100.5231860',
    checkinRadiusMeters: 100,
    isActive: true,
  };

  function createMockDeps() {
    const createdLogs: AttendanceLog[] = [];
    const repo: OpsRepositoryPort = {
      listAssignedBranchesForUser: vi.fn(async (orgId) =>
        orgId === 'org-a'
          ? [
              {
                id: branchA.id,
                name: branchA.name,
                address: null,
                lat: Number(branchA.lat),
                lng: Number(branchA.lng),
                checkinRadiusMeters: branchA.checkinRadiusMeters,
              },
            ]
          : []
      ),
      listTodayAttendance: vi.fn(async () => []),
      listChecklistTemplates: vi.fn(async () => []),
      createChecklistTemplate: vi.fn(),
      updateChecklistTemplate: vi.fn(),
      deleteChecklistTemplate: vi.fn(),
      findBranchById: vi.fn(async (orgId, branchId) => {
        if (orgId === 'org-a' && branchId === branchA.id) {
          return branchA;
        }
        return null;
      }),
      findBranchByCheckinToken: vi.fn(async (orgId, token) => {
        if (orgId === 'org-a' && token === 'qr-branch-a-token') {
          return branchA;
        }
        return null;
      }),
      findBranchNameById: vi.fn(async () => branchA.name),
      findOpenAttendanceForUser: vi.fn(async () => null),
      findAttendanceById: vi.fn(async () => null),
      findShiftDetailsByAttendanceId: vi.fn(async () => null),
      createAttendanceLog: vi.fn(async (orgId, data) => {
        const log: AttendanceLog = {
          id: 'att-1',
          orgId,
          branchId: data.branchId,
          userId: data.userId,
          checkInAt: new Date(),
          checkOutAt: null,
          checkInLat: data.checkInLat,
          checkInLng: data.checkInLng,
          distanceMeters: data.distanceMeters,
          checkInPhotoKey: data.checkInPhotoKey,
          checkOutPhotoKey: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        createdLogs.push(log);
        return log;
      }),
      completeAttendanceLog: vi.fn(),
      submitShiftReportAtomic: vi.fn(),
    };

    const storage: StoragePort = {
      upload: vi.fn(async ({ path }) => ({ fileKey: path })),
      getSignedUrl: vi.fn(async () => 'https://signed.local/photo.webp'),
      deleteObject: vi.fn(async () => {}),
    };

    return { repo, storage, useCases: createOpsUseCases({ repo, storage }), createdLogs };
  }

  it('rejects cross-tenant check-in when QR token belongs to another organization', async () => {
    const { useCases, repo } = createMockDeps();
    const res = await useCases.checkIn(orgBContext, {
      checkinQrToken: 'qr-branch-a-token',
      lat: 13.736717,
      lng: 100.523186,
      photoKey: 'org-b/branch-b1/ops/2026-12/photo.webp',
    });

    expect(res.isErr()).toBe(true);
    if (res.isErr()) {
      expect(res.error.code).toBe('NOT_FOUND');
    }
    expect(repo.findBranchByCheckinToken).toHaveBeenCalledWith('org-b', 'qr-branch-a-token');
  });

  it('rejects check-in outside geofence radius when no overrideReason is provided', async () => {
    const { useCases } = createMockDeps();
    const res = await useCases.checkIn(orgAContext, {
      checkinQrToken: 'qr-branch-a-token',
      lat: 13.741717, // ~556m away
      lng: 100.523186,
      photoKey: 'org-a/branch-a1/ops/2026-12/photo.webp',
    });

    expect(res.isErr()).toBe(true);
    if (res.isErr()) {
      expect(res.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('allows check-in inside geofence radius and records computed distanceMeters', async () => {
    const { useCases } = createMockDeps();
    const res = await useCases.checkIn(orgAContext, {
      checkinQrToken: 'qr-branch-a-token',
      lat: 13.7369, // ~20m away
      lng: 100.523186,
      photoKey: 'org-a/branch-a1/ops/2026-12/photo.webp',
    });

    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value.attendance.orgId).toBe('org-a');
      expect(res.value.attendance.distanceMeters).toBeLessThanOrEqual(100);
    }
  });

  it('uploads ops photos to shop-media using the canonical tenant key template', async () => {
    const { useCases, storage } = createMockDeps();
    const res = await useCases.uploadOpsPhoto(orgAContext, {
      branchId: 'branch-a1',
      buffer: new Uint8Array([1, 2, 3, 4]),
      contentType: 'image/webp',
    });

    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value.fileKey).toMatch(
        /^org-a\/branch-a1\/ops\/\d{4}-\d{2}\/[0-9a-f-]+\.webp$/
      );
    }
    expect(storage.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        bucket: 'shop-media',
        contentType: 'image/webp',
      })
    );
  });

  it('rejects check-in when selected branchId does not match scanned QR branch', async () => {
    const { useCases } = createMockDeps();
    const res = await useCases.checkIn(orgAContext, {
      branchId: '00000000-0000-4000-8000-000000000099',
      checkinQrToken: 'qr-branch-a-token',
      lat: 13.7369,
      lng: 100.523186,
      photoKey: 'org-a/branch-a1/ops/2026-12/photo.webp',
    });

    expect(res.isErr()).toBe(true);
    if (res.isErr()) {
      expect(res.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('allows check-in by selected branchId + GPS without requiring QR scan', async () => {
    const { useCases, repo } = createMockDeps();
    const uuidBranchId = '00000000-0000-4000-8000-000000000011';
    vi.mocked(repo.findBranchById).mockResolvedValueOnce({
      ...branchA,
      id: uuidBranchId,
    });
    vi.mocked(repo.listAssignedBranchesForUser).mockResolvedValueOnce([
      {
        id: uuidBranchId,
        name: branchA.name,
        address: null,
        lat: Number(branchA.lat),
        lng: Number(branchA.lng),
        checkinRadiusMeters: branchA.checkinRadiusMeters,
      },
    ]);

    const res = await useCases.checkIn(orgAContext, {
      branchId: uuidBranchId,
      lat: 13.7369,
      lng: 100.523186,
      photoKey: 'org-a/branch-a1/ops/2026-12/photo.webp',
    });

    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value.attendance.branchId).toBe(uuidBranchId);
    }
  });

  it('resolves branch from valid check-in QR token within tenant scope', async () => {
    const { useCases, repo } = createMockDeps();
    const res = await useCases.resolveBranchByCheckinToken(orgAContext, 'qr-branch-a-token');

    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value.id).toBe(branchA.id);
      expect(res.value.name).toBe(branchA.name);
      expect(res.value.checkinRadiusMeters).toBe(100);
    }
    expect(repo.findBranchByCheckinToken).toHaveBeenCalledWith('org-a', 'qr-branch-a-token');
  });

  it('rejects QR branch lookup across tenants or for unassigned maid branch', async () => {
    const { useCases, repo } = createMockDeps();

    const crossTenant = await useCases.resolveBranchByCheckinToken(
      orgBContext,
      'qr-branch-a-token'
    );
    expect(crossTenant.isErr()).toBe(true);
    if (crossTenant.isErr()) {
      expect(crossTenant.error.code).toBe('NOT_FOUND');
    }

    vi.mocked(repo.listAssignedBranchesForUser).mockResolvedValueOnce([
      {
        id: 'branch-other',
        name: 'Other Branch',
        address: null,
        lat: 13.7,
        lng: 100.5,
        checkinRadiusMeters: 100,
      },
    ]);
    const unassigned = await useCases.resolveBranchByCheckinToken(
      orgAContext,
      'qr-branch-a-token'
    );
    expect(unassigned.isErr()).toBe(true);
    if (unassigned.isErr()) {
      expect(unassigned.error.code).toBe('FORBIDDEN');
    }
  });
});
