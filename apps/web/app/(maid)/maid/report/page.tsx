import { redirect } from 'next/navigation';
import { container } from '@/lib/container';
import { buildCheckInRequiredRedirectUrl } from '@/lib/maid-redirect';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ReportIssueClient } from './report-client';

export default async function MaidReportPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const currentPath = token
    ? `/maid/report?token=${encodeURIComponent(token)}`
    : '/maid/report';

  const { tenant } = await requireMaidSessionOrRedirect(currentPath);
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    redirect(buildCheckInRequiredRedirectUrl(currentPath));
  }

  const initialAssetResult = token
    ? await container.asset.resolveAssetByQrToken(tenant, token)
    : null;
  const initialAsset =
    initialAssetResult && initialAssetResult.isOk() ? initialAssetResult.value : null;

  return (
    <ReportIssueClient
      defaultBranchId={shiftResult.value.attendance.branchId}
      initialAsset={initialAsset}
    />
  );
}
