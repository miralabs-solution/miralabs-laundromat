import type { DbClient } from '@laundro/db';
import type { StoragePort } from '@laundro/ports';
import { createOpsUseCases, type OpsModule } from './application/ops.use-cases.js';
import { DrizzleOpsRepository } from './infrastructure/drizzle-ops.repo.js';

export { buildMediaStorageKey, haversineDistanceMeters } from './domain/geo.js';
export type {
  ActiveShiftSummary,
  AssignedBranchOption,
  AttendanceLog,
  CheckInInput,
  CheckOutInput,
  ChecklistTemplate,
  CreateChecklistTemplateInput,
  ShiftDetails,
  ShiftDetailsItem,
  ShiftReport,
  ShiftReportItem,
  SubmitShiftReportInput,
  SupplyLevel,
  TodayAttendanceSummary,
  UpdateChecklistTemplateInput,
} from './domain/ops.types.js';
export {
  checkInSchema,
  checkOutSchema,
  createChecklistTemplateSchema,
  submitShiftReportSchema,
  supplyLevelSchema,
  updateChecklistTemplateSchema,
} from './domain/ops.types.js';
export type { OpsModule };

export interface CreateOpsModuleDeps {
  db: DbClient;
  storage: StoragePort;
}

export function createOpsModule({ db, storage }: CreateOpsModuleDeps): OpsModule {
  const repo = new DrizzleOpsRepository(db);
  return createOpsUseCases({ repo, storage });
}
