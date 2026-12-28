import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import type { StoragePort } from '@laundro/ports';
import { buildMediaStorageKey, haversineDistanceMeters } from '../domain/geo.js';
import {
  assertCanManageChecklists,
  checkInSchema,
  checkOutSchema,
  createChecklistTemplateSchema,
  submitShiftReportSchema,
  updateChecklistTemplateSchema,
  type ActiveShiftSummary,
  type AssignedBranchOption,
  type AttendanceLog,
  type CheckInInput,
  type CheckOutInput,
  type ChecklistTemplate,
  type CreateChecklistTemplateInput,
  type OpsRepositoryPort,
  type ShiftDetails,
  type ShiftReport,
  type ShiftReportItem,
  type SubmitShiftReportInput,
  type TodayAttendanceSummary,
  type UpdateChecklistTemplateInput,
} from '../domain/ops.types.js';

export const MEDIA_BUCKET = 'shop-media';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

export interface OpsUseCasesDeps {
  repo: OpsRepositoryPort;
  storage: StoragePort;
}

export function createOpsUseCases({ repo, storage }: OpsUseCasesDeps) {
  return {
    async listMyBranches(
      ctx: TenantContext
    ): Promise<Result<AssignedBranchOption[], AppError>> {
      try {
        const branches = await repo.listAssignedBranchesForUser(ctx.orgId, ctx.userId);
        return ok(branches);
      } catch (error) {
        return err(toAppError(error, 'Failed to load assigned branches.'));
      }
    },

    async resolveBranchByCheckinToken(
      ctx: TenantContext,
      checkinQrToken: string
    ): Promise<
      Result<
        {
          id: string;
          name: string;
          lat: number;
          lng: number;
          checkinRadiusMeters: number;
        },
        AppError
      >
    > {
      const trimmed = checkinQrToken.trim();
      if (!trimmed) {
        return err(new ValidationError('Branch check-in QR token is required.'));
      }

      try {
        const branch = await repo.findBranchByCheckinToken(ctx.orgId, trimmed);
        if (!branch || !branch.isActive) {
          return err(
            new NotFoundError(
              'ไม่พบรหัส QR สาขานี้ในองค์กรของคุณ กรุณาสแกน QR เช็กอินประจำสาขาใหม่อีกครั้ง'
            )
          );
        }

        const assignedBranches = await repo.listAssignedBranchesForUser(ctx.orgId, ctx.userId);
        if (
          ctx.role === 'maid' &&
          assignedBranches.length > 0 &&
          !assignedBranches.some((b) => b.id === branch.id)
        ) {
          return err(
            new ForbiddenError(`คุณยังไม่ได้รับมอบหมายให้เข้างานที่สาขา "${branch.name}"`)
          );
        }

        return ok({
          id: branch.id,
          name: branch.name,
          lat: Number(branch.lat),
          lng: Number(branch.lng),
          checkinRadiusMeters: branch.checkinRadiusMeters,
        });
      } catch (error) {
        return err(toAppError(error, 'Failed to resolve branch from QR code.'));
      }
    },

    async listTodayAttendance(
      ctx: TenantContext
    ): Promise<Result<TodayAttendanceSummary[], AppError>> {
      try {
        const now = new Date();
        const bangkokOffsetMs = 7 * 60 * 60 * 1000;
        const local = new Date(now.getTime() + bangkokOffsetMs);
        const startOfLocalDayUtc = new Date(
          Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) -
            bangkokOffsetMs
        );
        const rows = await repo.listTodayAttendance(ctx.orgId, startOfLocalDayUtc);
        return ok(rows);
      } catch (error) {
        return err(toAppError(error, 'Failed to load today attendance logs.'));
      }
    },

    async getShiftDetails(
      ctx: TenantContext,
      attendanceLogId: string
    ): Promise<Result<ShiftDetails, AppError>> {
      if (!attendanceLogId.trim()) {
        return err(new ValidationError('attendanceLogId is required.'));
      }
      try {
        const details = await repo.findShiftDetailsByAttendanceId(
          ctx.orgId,
          attendanceLogId.trim()
        );
        if (!details) {
          return err(new NotFoundError('Shift record not found.'));
        }
        if (ctx.role === 'maid' && details.attendance.userId !== ctx.userId) {
          return err(new ForbiddenError('You can only view your own shift details.'));
        }
        return ok(details);
      } catch (error) {
        return err(toAppError(error, 'Failed to load shift details.'));
      }
    },
    async listChecklistTemplates(
      ctx: TenantContext,
      filter?: { branchId?: string; activeOnly?: boolean }
    ): Promise<Result<ChecklistTemplate[], AppError>> {
      try {
        const templates = await repo.listChecklistTemplates(ctx.orgId, filter);
        return ok(templates);
      } catch (error) {
        return err(toAppError(error, 'Failed to list checklist templates.'));
      }
    },

    async createChecklistTemplate(
      ctx: TenantContext,
      input: CreateChecklistTemplateInput
    ): Promise<Result<ChecklistTemplate, AppError>> {
      try {
        assertCanManageChecklists(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = createChecklistTemplateSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid checklist template input',
            parsed.error
          )
        );
      }

      try {
        const created = await repo.createChecklistTemplate(ctx.orgId, {
          branchId: parsed.data.branchId ?? null,
          title: parsed.data.title,
          requiresPhoto: parsed.data.requiresPhoto,
          sortOrder: parsed.data.sortOrder,
        });
        return ok(created);
      } catch (error) {
        return err(toAppError(error, 'Failed to create checklist template.'));
      }
    },

    async updateChecklistTemplate(
      ctx: TenantContext,
      templateId: string,
      input: UpdateChecklistTemplateInput
    ): Promise<Result<ChecklistTemplate, AppError>> {
      try {
        assertCanManageChecklists(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = updateChecklistTemplateSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid checklist update input',
            parsed.error
          )
        );
      }

      try {
        const updated = await repo.updateChecklistTemplate(ctx.orgId, templateId, {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.requiresPhoto !== undefined
            ? { requiresPhoto: parsed.data.requiresPhoto }
            : {}),
          ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        });
        if (!updated) {
          return err(new NotFoundError('Checklist template not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to update checklist template.'));
      }
    },

    async deleteChecklistTemplate(
      ctx: TenantContext,
      templateId: string
    ): Promise<Result<{ deleted: boolean }, AppError>> {
      try {
        assertCanManageChecklists(ctx);
        const deleted = await repo.deleteChecklistTemplate(ctx.orgId, templateId);
        if (!deleted) {
          return err(new NotFoundError('Checklist template not found.'));
        }
        return ok({ deleted: true });
      } catch (error) {
        return err(toAppError(error, 'Failed to delete checklist template.'));
      }
    },

    async getActiveShift(
      ctx: TenantContext
    ): Promise<Result<ActiveShiftSummary | null, AppError>> {
      try {
        const attendance = await repo.findOpenAttendanceForUser(ctx.orgId, ctx.userId);
        if (!attendance) {
          return ok(null);
        }
        const [branchName, templates] = await Promise.all([
          repo.findBranchNameById(ctx.orgId, attendance.branchId),
          repo.listChecklistTemplates(ctx.orgId, {
            branchId: attendance.branchId,
            activeOnly: true,
          }),
        ]);
        return ok({
          attendance,
          branchName: branchName ?? 'Branch',
          templates,
        });
      } catch (error) {
        return err(toAppError(error, 'Failed to load active shift.'));
      }
    },

    async checkIn(
      ctx: TenantContext,
      input: CheckInInput
    ): Promise<Result<{ attendance: AttendanceLog; branchName: string }, AppError>> {
      const parsed = checkInSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid check-in input',
            parsed.error
          )
        );
      }

      try {
        const existingShift = await repo.findOpenAttendanceForUser(ctx.orgId, ctx.userId);
        if (existingShift) {
          return err(
            new ConflictError('You already have an active shift. Please check out first.')
          );
        }

        const branch = parsed.data.checkinQrToken
          ? await repo.findBranchByCheckinToken(ctx.orgId, parsed.data.checkinQrToken)
          : parsed.data.branchId
            ? await repo.findBranchById(ctx.orgId, parsed.data.branchId)
            : null;

        if (!branch || !branch.isActive) {
          return err(
            new NotFoundError(
              parsed.data.checkinQrToken
                ? 'ไม่พบรหัส QR สาขานี้ในองค์กรของคุณ กรุณาสแกน QR เช็กอินประจำสาขาใหม่อีกครั้ง'
                : 'ไม่พบสาขาที่เลือกในองค์กรของคุณ กรุณาเลือกสาขาใหม่อีกครั้ง'
            )
          );
        }

        if (parsed.data.checkinQrToken && parsed.data.branchId && branch.id !== parsed.data.branchId) {
          return err(
            new ValidationError(
              `QR Code นี้เป็นของสาขา "${branch.name}" ไม่ตรงกับสาขาที่คุณเลือก กรุณาเลือกสาขาให้ตรงกันหรือสแกน QR ของสาขาที่ถูกต้อง`
            )
          );
        }

        const assignedBranches = await repo.listAssignedBranchesForUser(ctx.orgId, ctx.userId);
        if (
          ctx.role === 'maid' &&
          assignedBranches.length > 0 &&
          !assignedBranches.some((b) => b.id === branch.id)
        ) {
          return err(
            new ForbiddenError(`คุณยังไม่ได้รับมอบหมายให้เข้างานที่สาขา "${branch.name}"`)
          );
        }

        const distanceMeters = haversineDistanceMeters(
          Number(branch.lat),
          Number(branch.lng),
          parsed.data.lat,
          parsed.data.lng
        );

        if (distanceMeters > branch.checkinRadiusMeters && !parsed.data.overrideReason) {
          return err(
            new ValidationError(
              `พิกัดของคุณอยู่ห่างจากสาขา "${branch.name}" ${distanceMeters} ม. (อนุญาตไม่เกิน ±${branch.checkinRadiusMeters} ม.) กรุณาขยับเข้าใกล้หน้าร้าน ตรวจสอบว่าเลือกสาขาถูกต้อง หรือระบุหมายเหตุกรณี GPS คลาดเคลื่อน`,
              undefined,
              { distanceMeters, allowedRadiusMeters: branch.checkinRadiusMeters }
            )
          );
        }

        const attendance = await repo.createAttendanceLog(ctx.orgId, {
          branchId: branch.id,
          userId: ctx.userId,
          checkInLat: parsed.data.lat.toFixed(7),
          checkInLng: parsed.data.lng.toFixed(7),
          distanceMeters,
          checkInPhotoKey: parsed.data.photoKey,
        });

        return ok({ attendance, branchName: branch.name });
      } catch (error) {
        return err(toAppError(error, 'Failed to record check-in.'));
      }
    },

    async checkOut(
      ctx: TenantContext,
      input: CheckOutInput
    ): Promise<Result<AttendanceLog, AppError>> {
      const parsed = checkOutSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid check-out input',
            parsed.error
          )
        );
      }

      try {
        const updated = await repo.completeAttendanceLog(
          ctx.orgId,
          parsed.data.attendanceLogId,
          ctx.userId,
          parsed.data.photoKey ?? null
        );
        if (!updated) {
          return err(new NotFoundError('Active attendance log not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to record check-out.'));
      }
    },

    async submitShiftReport(
      ctx: TenantContext,
      input: SubmitShiftReportInput
    ): Promise<
      Result<{ report: ShiftReport; items: ShiftReportItem[]; attendance: AttendanceLog }, AppError>
    > {
      const parsed = submitShiftReportSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid shift report input',
            parsed.error
          )
        );
      }

      try {
        const attendance = await repo.findAttendanceById(
          ctx.orgId,
          parsed.data.attendanceLogId
        );
        if (!attendance) {
          return err(new NotFoundError('Attendance log not found.'));
        }
        if (attendance.userId !== ctx.userId && ctx.role !== 'owner' && ctx.role !== 'manager') {
          return err(new ForbiddenError('You can only submit reports for your own shift.'));
        }
        if (attendance.checkOutAt) {
          return err(new ConflictError('This shift has already been checked out.'));
        }

        const templates = await repo.listChecklistTemplates(ctx.orgId, {
          branchId: attendance.branchId,
          activeOnly: true,
        });
        const templateMap = new Map(templates.map((t) => [t.id, t]));

        for (const item of parsed.data.items) {
          const tpl = templateMap.get(item.templateId);
          if (tpl?.requiresPhoto && item.isChecked && !item.photoKey) {
            return err(
              new ValidationError(`Photo is required for checklist item "${tpl.title}".`)
            );
          }
        }

        const submitted = await repo.submitShiftReportAtomic(ctx.orgId, {
          branchId: attendance.branchId,
          attendanceLogId: attendance.id,
          submittedBy: ctx.userId,
          waterMeter: parsed.data.waterMeter ?? null,
          electricMeter: parsed.data.electricMeter ?? null,
          gasLevel: parsed.data.gasLevel ?? null,
          detergentLevel: parsed.data.detergentLevel ?? null,
          notes: parsed.data.notes || null,
          checkOutPhotoKey: parsed.data.checkOutPhotoKey || null,
          items: parsed.data.items.map((item) => ({
            templateId: item.templateId,
            isChecked: item.isChecked,
            photoKey: item.photoKey || null,
            note: item.note || null,
          })),
        });

        return ok(submitted);
      } catch (error) {
        return err(toAppError(error, 'Failed to submit shift report.'));
      }
    },

    async uploadOpsPhoto(
      ctx: TenantContext,
      params: { branchId: string; buffer: Uint8Array; contentType?: string }
    ): Promise<Result<{ fileKey: string }, AppError>> {
      if (!params.branchId.trim()) {
        return err(new ValidationError('branchId is required for photo upload.'));
      }
      if (params.buffer.byteLength === 0) {
        return err(new ValidationError('Image payload cannot be empty.'));
      }
      if (params.buffer.byteLength > 350 * 1024) {
        return err(
          new ValidationError('Compressed image exceeds maximum allowed size (300KB).')
        );
      }

      try {
        const path = buildMediaStorageKey({
          orgId: ctx.orgId,
          branchId: params.branchId,
          module: 'ops',
        });

        const uploaded = await storage.upload({
          bucket: MEDIA_BUCKET,
          path,
          buffer: params.buffer,
          contentType: params.contentType || 'image/webp',
        });

        return ok(uploaded);
      } catch (error) {
        return err(toAppError(error, 'Failed to upload operations photo.'));
      }
    },
  };
}

export type OpsModule = ReturnType<typeof createOpsUseCases>;
