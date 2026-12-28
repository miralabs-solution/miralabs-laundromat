import { redirect } from 'next/navigation';
import { container } from '@/lib/container';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ReportIssueClient } from './report-client';

export default async function MaidReportPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { tenant } = await requireMaidSessionOrRedirect();
  const shiftResult = await container.ops.getActiveShift(tenant);

  if (shiftResult.isErr() || !shiftResult.value) {
    redirect('/maid');
  }

  const { token } = await searchParams;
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
