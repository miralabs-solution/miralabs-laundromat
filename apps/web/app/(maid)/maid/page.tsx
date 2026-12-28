import { container } from '@/lib/container';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { MaidHomeClient, type ActiveShiftView } from './home-client';

export default async function MaidHomePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { tenant, displayName } = await requireMaidSessionOrRedirect();
  const { token } = await searchParams;

  const [shiftResult, branchesResult] = await Promise.all([
    container.ops.getActiveShift(tenant),
    container.ops.listMyBranches(tenant),
  ]);

  const activeShift: ActiveShiftView | null =
    shiftResult.isOk() && shiftResult.value
      ? {
          attendanceLogId: shiftResult.value.attendance.id,
          branchId: shiftResult.value.attendance.branchId,
          branchName: shiftResult.value.branchName,
          checkInAtIso: shiftResult.value.attendance.checkInAt.toISOString(),
          distanceMeters: shiftResult.value.attendance.distanceMeters,
          checklistCount: shiftResult.value.templates.length,
        }
      : null;

  const branches = branchesResult.isOk() ? branchesResult.value : [];

  return (
    <MaidHomeClient
      displayName={displayName}
      defaultBranchId={tenant.branchId}
      branches={branches}
      initialQrToken={token}
      activeShift={activeShift}
    />
  );
}
