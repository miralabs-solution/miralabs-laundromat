import { z } from 'zod';
import { ForbiddenError, type TenantContext } from '@laundro/kernel';

export const supplyLevelSchema = z.enum(['normal', 'low', 'empty']);
export type SupplyLevel = z.infer<typeof supplyLevelSchema>;

export const createChecklistTemplateSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required').optional().nullable(),
  title: z.string().trim().min(2, 'Checklist title must be at least 2 characters').max(255),
  requiresPhoto: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const updateChecklistTemplateSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  requiresPhoto: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

const optionalMeterSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val): string | null | 'INVALID' => {
    if (val === null || val === undefined) return null;
    if (typeof val === 'number') {
      return Number.isFinite(val) && val >= 0 ? val.toFixed(2) : 'INVALID';
    }
    const trimmed = val.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed.toFixed(2) : 'INVALID';
  })
  .refine((val): val is string | null => val !== 'INVALID', {
    message: 'Meter reading must be a non-negative number',
  });

export const checkInSchema = z
  .object({
    branchId: z.string().uuid('Valid branchId is required').optional(),
    checkinQrToken: z.string().trim().min(8, 'Valid branch check-in QR token is required').optional(),
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    photoKey: z.string().trim().min(5, 'Check-in storefront photo is required'),
    overrideReason: z.string().trim().max(500).optional(),
  })
  .refine((data) => Boolean(data.branchId || data.checkinQrToken), {
    message: 'กรุณาเลือกสาขาหรือสแกน QR เช็กอินประจำสาขา',
  });

export const checkOutSchema = z.object({
  attendanceLogId: z.string().uuid('Valid attendanceLogId is required'),
  photoKey: z.string().trim().min(5).optional().nullable(),
});

export const shiftReportItemInputSchema = z.object({
  templateId: z.string().uuid('Valid templateId is required'),
  isChecked: z.boolean(),
  photoKey: z.string().trim().optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
});

export const submitShiftReportSchema = z.object({
  attendanceLogId: z.string().uuid('Valid attendanceLogId is required'),
  items: z.array(shiftReportItemInputSchema),
  waterMeter: optionalMeterSchema.optional(),
  electricMeter: optionalMeterSchema.optional(),
  gasLevel: supplyLevelSchema.optional().nullable(),
  detergentLevel: supplyLevelSchema.optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  checkOutPhotoKey: z.string().trim().optional().nullable(),
});

export type CreateChecklistTemplateInput = z.input<typeof createChecklistTemplateSchema>;
export type UpdateChecklistTemplateInput = z.input<typeof updateChecklistTemplateSchema>;
export type CheckInInput = z.input<typeof checkInSchema>;
export type CheckOutInput = z.input<typeof checkOutSchema>;
export type SubmitShiftReportInput = z.input<typeof submitShiftReportSchema>;

export interface ChecklistTemplate {
  id: string;
  orgId: string;
  branchId: string | null;
  title: string;
  requiresPhoto: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface BranchCheckinTarget {
  id: string;
  orgId: string;
  name: string;
  lat: string;
  lng: string;
  checkinRadiusMeters: number;
  isActive: boolean;
}

export interface AttendanceLog {
  id: string;
  orgId: string;
  branchId: string;
  userId: string;
  checkInAt: Date;
  checkOutAt: Date | null;
  checkInLat: string;
  checkInLng: string;
  distanceMeters: number;
  checkInPhotoKey: string;
  checkOutPhotoKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShiftReport {
  id: string;
  orgId: string;
  branchId: string;
  attendanceLogId: string;
  submittedBy: string;
  waterMeter: string | null;
  electricMeter: string | null;
  gasLevel: string | null;
  detergentLevel: string | null;
  notes: string | null;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShiftReportItem {
  id: string;
  orgId: string;
  shiftReportId: string;
  templateId: string;
  isChecked: boolean;
  photoKey: string | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ActiveShiftSummary {
  attendance: AttendanceLog;
  branchName: string;
  templates: ChecklistTemplate[];
}

export interface TodayAttendanceSummary {
  id: string;
  branchId: string;
  branchName: string;
  userId: string;
  staffName: string;
  checkInAt: Date;
  checkOutAt: Date | null;
  distanceMeters: number;
}

export interface ShiftDetailsItem {
  id: string;
  templateId: string;
  templateTitle: string;
  isChecked: boolean;
  photoKey: string | null;
  note: string | null;
}

export interface ShiftDetails {
  attendance: {
    id: string;
    branchId: string;
    branchName: string;
    userId: string;
    staffName: string;
    checkInAt: Date;
    checkOutAt: Date | null;
    checkInLat: string;
    checkInLng: string;
    distanceMeters: number;
    checkInPhotoKey: string;
    checkOutPhotoKey: string | null;
  };
  report: {
    id: string;
    waterMeter: string | null;
    electricMeter: string | null;
    gasLevel: string | null;
    detergentLevel: string | null;
    notes: string | null;
    submittedAt: Date;
  } | null;
  items: ShiftDetailsItem[];
}

export function assertCanManageChecklists(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager') {
    throw new ForbiddenError('Only owners or managers can configure checklist templates.');
  }
}

export interface AssignedBranchOption {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  checkinRadiusMeters: number;
}

export interface OpsRepositoryPort {
  listAssignedBranchesForUser(orgId: string, userId: string): Promise<AssignedBranchOption[]>;
  listTodayAttendance(orgId: string, startOfDayUtc: Date): Promise<TodayAttendanceSummary[]>;
  listChecklistTemplates(
    orgId: string,
    filter?: { branchId?: string; activeOnly?: boolean }
  ): Promise<ChecklistTemplate[]>;
  createChecklistTemplate(
    orgId: string,
    data: {
      branchId: string | null;
      title: string;
      requiresPhoto: boolean;
      sortOrder: number;
    }
  ): Promise<ChecklistTemplate>;
  updateChecklistTemplate(
    orgId: string,
    templateId: string,
    data: Partial<{
      title: string;
      requiresPhoto: boolean;
      sortOrder: number;
      isActive: boolean;
    }>
  ): Promise<ChecklistTemplate | null>;
  deleteChecklistTemplate(orgId: string, templateId: string): Promise<boolean>;

  findBranchById(
    orgId: string,
    branchId: string
  ): Promise<BranchCheckinTarget | null>;
  findBranchByCheckinToken(
    orgId: string,
    checkinQrToken: string
  ): Promise<BranchCheckinTarget | null>;
  findBranchNameById(orgId: string, branchId: string): Promise<string | null>;

  findOpenAttendanceForUser(orgId: string, userId: string): Promise<AttendanceLog | null>;
  findAttendanceById(orgId: string, attendanceLogId: string): Promise<AttendanceLog | null>;
  findShiftDetailsByAttendanceId(
    orgId: string,
    attendanceLogId: string
  ): Promise<ShiftDetails | null>;
  createAttendanceLog(
    orgId: string,
    data: {
      branchId: string;
      userId: string;
      checkInLat: string;
      checkInLng: string;
      distanceMeters: number;
      checkInPhotoKey: string;
    }
  ): Promise<AttendanceLog>;
  completeAttendanceLog(
    orgId: string,
    attendanceLogId: string,
    userId: string,
    checkOutPhotoKey: string | null
  ): Promise<AttendanceLog | null>;

  submitShiftReportAtomic(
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
  ): Promise<{ report: ShiftReport; items: ShiftReportItem[]; attendance: AttendanceLog }>;
}
