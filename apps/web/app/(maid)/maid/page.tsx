import { container } from '@/lib/container';
import { sanitizeMaidNextPath } from '@/lib/maid-redirect';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { MaidHomeClient, type ActiveShiftView } from './home-client';

export default async function MaidHomePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; notice?: string; next?: string }>;
}) {
  const { token, notice, next } = await searchParams;

  const currentParams = new URLSearchParams();
  if (token) currentParams.set('token', token);
  if (notice) currentParams.set('notice', notice);
  if (next) currentParams.set('next', next);
  const currentPath = currentParams.toString()
    ? `/maid?${currentParams.toString()}`
    : '/maid';

  const { tenant, displayName } = await requireMaidSessionOrRedirect(currentPath);

  const [shiftResult, branchesResult, qrBranchResult] = await Promise.all([
    container.ops.getActiveShift(tenant),
    container.ops.listMyBranches(tenant),
    token ? container.ops.resolveBranchByCheckinToken(tenant, token) : Promise.resolve(null),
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
  const initialQrBranchId =
    qrBranchResult && qrBranchResult.isOk() ? qrBranchResult.value.id : undefined;
  const initialQrError =
    qrBranchResult && qrBranchResult.isErr() ? qrBranchResult.error.message : undefined;
  const sanitizedNext = next ? sanitizeMaidNextPath(next) : undefined;
  const postCheckInNext =
    sanitizedNext && sanitizedNext !== '/maid' ? sanitizedNext : undefined;

  return (
    <MaidHomeClient
      displayName={displayName}
      defaultBranchId={tenant.branchId}
      branches={branches}
      initialQrToken={initialQrError ? undefined : token}
      initialQrBranchId={initialQrBranchId}
      initialQrError={initialQrError}
      notice={notice === 'checkin_required' ? 'checkin_required' : undefined}
      postCheckInNext={postCheckInNext}
      activeShift={activeShift}
    />
  );
}
