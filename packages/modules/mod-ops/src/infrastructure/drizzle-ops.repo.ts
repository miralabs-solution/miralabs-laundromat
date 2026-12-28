import { and, asc, desc, eq, gte, isNull, or, type SQL } from 'drizzle-orm';
import {
  attendanceLogs,
  branchAssignments,
  branches,
  checklistTemplates,
  createScopedRepo,
  shiftReportItems,
  shiftReports,
  users,
  type DbClient,
} from '@laundro/db';
import { ExternalProviderError, NotFoundError } from '@laundro/kernel';
import type {
  AssignedBranchOption,
  AttendanceLog,
  BranchCheckinTarget,
  ChecklistTemplate,
  OpsRepositoryPort,
  ShiftDetails,
  ShiftReport,
  ShiftReportItem,
  TodayAttendanceSummary,
} from '../domain/ops.types.js';

function translatePgError(error: unknown, fallbackMessage: string): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (code === '23503') {
    throw new NotFoundError('Referenced record does not exist.', error);
  }

  throw new ExternalProviderError(fallbackMessage, error, { provider: 'postgres' });
}

export class DrizzleOpsRepository implements OpsRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async listAssignedBranchesForUser(
    orgId: string,
    userId: string
  ): Promise<AssignedBranchOption[]> {
    try {
      const assigned = await this.db
        .select({
          id: branches.id,
          name: branches.name,
          address: branches.address,
          lat: branches.lat,
          lng: branches.lng,
          checkinRadiusMeters: branches.checkinRadiusMeters,
        })
        .from(branchAssignments)
        .innerJoin(branches, eq(branchAssignments.branchId, branches.id))
        .where(
          and(
            eq(branchAssignments.orgId, orgId),
            eq(branchAssignments.userId, userId),
            eq(branches.orgId, orgId),
            eq(branches.isActive, true)
          )
        )
        .orderBy(asc(branches.name));

      const rows =
        assigned.length > 0
          ? assigned
          : await this.db
              .select({
                id: branches.id,
                name: branches.name,
                address: branches.address,
                lat: branches.lat,
                lng: branches.lng,
                checkinRadiusMeters: branches.checkinRadiusMeters,
              })
              .from(branches)
              .where(and(eq(branches.orgId, orgId), eq(branches.isActive, true)))
              .orderBy(asc(branches.name));

      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        lat: Number(row.lat),
        lng: Number(row.lng),
        checkinRadiusMeters: row.checkinRadiusMeters,
      }));
    } catch (error) {
      translatePgError(error, 'Failed to list assigned branches.');
    }
  }

  async listTodayAttendance(
    orgId: string,
    startOfDayUtc: Date
  ): Promise<TodayAttendanceSummary[]> {
    try {
      return await this.db
        .select({
          id: attendanceLogs.id,
          branchId: attendanceLogs.branchId,
          branchName: branches.name,
          userId: attendanceLogs.userId,
          staffName: users.displayName,
          checkInAt: attendanceLogs.checkInAt,
          checkOutAt: attendanceLogs.checkOutAt,
          distanceMeters: attendanceLogs.distanceMeters,
        })
        .from(attendanceLogs)
        .innerJoin(branches, eq(attendanceLogs.branchId, branches.id))
        .innerJoin(users, eq(attendanceLogs.userId, users.id))
        .where(
          and(
            eq(attendanceLogs.orgId, orgId),
            gte(attendanceLogs.checkInAt, startOfDayUtc)
          )
        )
        .orderBy(desc(attendanceLogs.checkInAt));
    } catch (error) {
      translatePgError(error, 'Failed to query today attendance.');
    }
  }

  async listChecklistTemplates(
    orgId: string,
    filter?: { branchId?: string; activeOnly?: boolean }
  ): Promise<ChecklistTemplate[]> {
    try {
      const conditions: SQL[] = [eq(checklistTemplates.orgId, orgId)];
      if (filter?.branchId) {
        conditions.push(
          or(
            eq(checklistTemplates.branchId, filter.branchId),
            isNull(checklistTemplates.branchId)
          )!
        );
      }
      if (filter?.activeOnly) {
        conditions.push(eq(checklistTemplates.isActive, true));
      }

      return await this.db
        .select()
        .from(checklistTemplates)
        .where(and(...conditions))
        .orderBy(asc(checklistTemplates.sortOrder), asc(checklistTemplates.createdAt));
    } catch (error) {
      translatePgError(error, 'Failed to list checklist templates.');
    }
  }

  async createChecklistTemplate(
    orgId: string,
    data: {
      branchId: string | null;
      title: string;
      requiresPhoto: boolean;
      sortOrder: number;
    }
  ): Promise<ChecklistTemplate> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(checklistTemplates, data);
      if (!created) {
        throw new ExternalProviderError('Failed to insert checklist template.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create checklist template.');
    }
  }

  async updateChecklistTemplate(
    orgId: string,
    templateId: string,
    data: Partial<{
      title: string;
      requiresPhoto: boolean;
      sortOrder: number;
      isActive: boolean;
    }>
  ): Promise<ChecklistTemplate | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        checklistTemplates,
        { ...data, updatedAt: new Date() },
        eq(checklistTemplates.id, templateId)
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to update checklist template.');
    }
  }

  async deleteChecklistTemplate(orgId: string, templateId: string): Promise<boolean> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const deleted = await repo.delete(
        checklistTemplates,
        eq(checklistTemplates.id, templateId)
      );
      return deleted.length > 0;
    } catch (error) {
      translatePgError(error, 'Failed to delete checklist template.');
    }
  }

  async findBranchById(
    orgId: string,
    branchId: string
  ): Promise<BranchCheckinTarget | null> {
    try {
      const [branch] = await this.db
        .select({
          id: branches.id,
          orgId: branches.orgId,
          name: branches.name,
          lat: branches.lat,
          lng: branches.lng,
          checkinRadiusMeters: branches.checkinRadiusMeters,
          isActive: branches.isActive,
        })
        .from(branches)
        .where(and(eq(branches.orgId, orgId), eq(branches.id, branchId)))
        .limit(1);
      return branch ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up branch by id.');
    }
  }

  async findBranchByCheckinToken(
    orgId: string,
    checkinQrToken: string
  ): Promise<BranchCheckinTarget | null> {
    try {
      const [branch] = await this.db
        .select({
          id: branches.id,
          orgId: branches.orgId,
          name: branches.name,
          lat: branches.lat,
          lng: branches.lng,
          checkinRadiusMeters: branches.checkinRadiusMeters,
          isActive: branches.isActive,
        })
        .from(branches)
        .where(
          and(eq(branches.orgId, orgId), eq(branches.checkinQrToken, checkinQrToken))
        )
        .limit(1);
      return branch ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up branch by QR token.');
    }
  }

  async findBranchNameById(orgId: string, branchId: string): Promise<string | null> {
    try {
      const [branch] = await this.db
        .select({ name: branches.name })
        .from(branches)
        .where(and(eq(branches.orgId, orgId), eq(branches.id, branchId)))
        .limit(1);
      return branch?.name ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up branch name.');
    }
  }

  async findOpenAttendanceForUser(
    orgId: string,
    userId: string
  ): Promise<AttendanceLog | null> {
    try {
      const [row] = await this.db
        .select()
        .from(attendanceLogs)
        .where(
          and(
            eq(attendanceLogs.orgId, orgId),
            eq(attendanceLogs.userId, userId),
            isNull(attendanceLogs.checkOutAt)
          )
        )
        .orderBy(desc(attendanceLogs.checkInAt))
        .limit(1);
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up active attendance log.');
    }
  }

  async findAttendanceById(
    orgId: string,
    attendanceLogId: string
  ): Promise<AttendanceLog | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const row = await repo.findFirst(
        attendanceLogs,
        eq(attendanceLogs.id, attendanceLogId)
      );
      return row ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to look up attendance log.');
    }
  }

  async findShiftDetailsByAttendanceId(
    orgId: string,
    attendanceLogId: string
  ): Promise<ShiftDetails | null> {
    try {
      const [attRow] = await this.db
        .select({
          id: attendanceLogs.id,
          branchId: attendanceLogs.branchId,
          branchName: branches.name,
          userId: attendanceLogs.userId,
          staffName: users.displayName,
          checkInAt: attendanceLogs.checkInAt,
          checkOutAt: attendanceLogs.checkOutAt,
          checkInLat: attendanceLogs.checkInLat,
          checkInLng: attendanceLogs.checkInLng,
          distanceMeters: attendanceLogs.distanceMeters,
          checkInPhotoKey: attendanceLogs.checkInPhotoKey,
          checkOutPhotoKey: attendanceLogs.checkOutPhotoKey,
        })
        .from(attendanceLogs)
        .innerJoin(branches, eq(attendanceLogs.branchId, branches.id))
        .innerJoin(users, eq(attendanceLogs.userId, users.id))
        .where(
          and(
            eq(attendanceLogs.orgId, orgId),
            eq(attendanceLogs.id, attendanceLogId)
          )
        )
        .limit(1);

      if (!attRow) {
        return null;
      }

      const [reportRow] = await this.db
        .select({
          id: shiftReports.id,
          waterMeter: shiftReports.waterMeter,
          electricMeter: shiftReports.electricMeter,
          gasLevel: shiftReports.gasLevel,
          detergentLevel: shiftReports.detergentLevel,
          notes: shiftReports.notes,
          submittedAt: shiftReports.submittedAt,
        })
        .from(shiftReports)
        .where(
          and(
            eq(shiftReports.orgId, orgId),
            eq(shiftReports.attendanceLogId, attendanceLogId)
          )
        )
        .orderBy(desc(shiftReports.submittedAt))
        .limit(1);

      if (!reportRow) {
        return {
          attendance: attRow,
          report: null,
          items: [],
        };
      }

      const itemRows = await this.db
        .select({
          id: shiftReportItems.id,
          templateId: shiftReportItems.templateId,
          templateTitle: checklistTemplates.title,
          isChecked: shiftReportItems.isChecked,
          photoKey: shiftReportItems.photoKey,
          note: shiftReportItems.note,
        })
        .from(shiftReportItems)
        .innerJoin(
          checklistTemplates,
          eq(shiftReportItems.templateId, checklistTemplates.id)
        )
        .where(
          and(
            eq(shiftReportItems.orgId, orgId),
            eq(shiftReportItems.shiftReportId, reportRow.id)
          )
        )
        .orderBy(asc(checklistTemplates.sortOrder), asc(shiftReportItems.createdAt));

      return {
        attendance: attRow,
        report: reportRow,
        items: itemRows,
      };
    } catch (error) {
      translatePgError(error, 'Failed to load shift details.');
    }
  }

  async createAttendanceLog(
    orgId: string,
    data: {
      branchId: string;
      userId: string;
      checkInLat: string;
      checkInLng: string;
      distanceMeters: number;
      checkInPhotoKey: string;
    }
  ): Promise<AttendanceLog> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(attendanceLogs, data);
      if (!created) {
        throw new ExternalProviderError('Failed to create attendance log.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create attendance log.');
    }
  }

  async completeAttendanceLog(
    orgId: string,
    attendanceLogId: string,
    userId: string,
    checkOutPhotoKey: string | null
  ): Promise<AttendanceLog | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        attendanceLogs,
        {
          checkOutAt: new Date(),
          ...(checkOutPhotoKey ? { checkOutPhotoKey } : {}),
          updatedAt: new Date(),
        },
        and(
          eq(attendanceLogs.id, attendanceLogId),
          eq(attendanceLogs.userId, userId),
          isNull(attendanceLogs.checkOutAt)
        )!
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to complete attendance log.');
    }
  }

  async submitShiftReportAtomic(
    orgId: string,
    data: {
      branchId: string;
      attendanceLogId: string;
      submittedBy: string;
      waterMeter: string | null;
      electricMeter: string | null;
      gasLevel: string | null;
      detergentLevel: string | null;
      notes: string | null;
      checkOutPhotoKey: string | null;
      items: Array<{
        templateId: string;
        isChecked: boolean;
        photoKey: string | null;
        note: string | null;
      }>;
    }
  ): Promise<{ report: ShiftReport; items: ShiftReportItem[]; attendance: AttendanceLog }> {
    try {
      return await this.db.transaction(async (tx) => {
        const now = new Date();
        const [report] = await tx
          .insert(shiftReports)
          .values({
            orgId,
            branchId: data.branchId,
            attendanceLogId: data.attendanceLogId,
            submittedBy: data.submittedBy,
            waterMeter: data.waterMeter,
            electricMeter: data.electricMeter,
            gasLevel: data.gasLevel,
            detergentLevel: data.detergentLevel,
            notes: data.notes,
            submittedAt: now,
          })
          .returning();

        if (!report) {
          throw new ExternalProviderError('Failed to insert shift report.');
        }

        let insertedItems: ShiftReportItem[] = [];
        if (data.items.length > 0) {
          insertedItems = await tx
            .insert(shiftReportItems)
            .values(
              data.items.map((item) => ({
                orgId,
                shiftReportId: report.id,
                templateId: item.templateId,
                isChecked: item.isChecked,
                photoKey: item.photoKey,
                note: item.note,
              }))
            )
            .returning();
        }

        const [attendance] = await tx
          .update(attendanceLogs)
          .set({
            checkOutAt: now,
            ...(data.checkOutPhotoKey ? { checkOutPhotoKey: data.checkOutPhotoKey } : {}),
            updatedAt: now,
          })
          .where(
            and(
              eq(attendanceLogs.orgId, orgId),
              eq(attendanceLogs.id, data.attendanceLogId)
            )
          )
          .returning();

        if (!attendance) {
          throw new NotFoundError('Attendance log not found during shift checkout.');
        }

        return { report, items: insertedItems, attendance };
      });
    } catch (error) {
      translatePgError(error, 'Failed to submit shift report.');
    }
  }
}
