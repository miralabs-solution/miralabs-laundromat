export interface BranchAttendanceLike {
  branchId: string;
  checkInAt: Date;
}

/**
 * Returns a map of branchId -> newest attendance record for that branch.
 * Handles both pre-sorted (newest-first) and unsorted lists deterministically.
 */
export function pickLatestAttendanceByBranch<T extends BranchAttendanceLike>(
  rows: readonly T[]
): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows) {
    const existing = map.get(row.branchId);
    if (!existing || row.checkInAt.getTime() > existing.checkInAt.getTime()) {
      map.set(row.branchId, row);
    }
  }
  return map;
}
