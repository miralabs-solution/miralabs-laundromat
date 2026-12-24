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

  const shiftResult = await container.ops.getActiveShift(tenant);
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

  return (
    <MaidHomeClient
      displayName={displayName}
      defaultBranchId={tenant.branchId}
      initialQrToken={token}
      activeShift={activeShift}
    />
  );
}
