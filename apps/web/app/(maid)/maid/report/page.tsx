import { container } from '@/lib/container';
import { requireMaidSessionOrRedirect } from '@/lib/session';
import { ReportIssueClient } from './report-client';

export default async function MaidReportPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { tenant } = await requireMaidSessionOrRedirect();
  const { token } = await searchParams;

  const [initialAssetResult, branchesResult] = await Promise.all([
    token ? container.asset.resolveAssetByQrToken(tenant, token) : Promise.resolve(null),
    tenant.branchId ? Promise.resolve(null) : container.org.listBranches(tenant),
  ]);

  const initialAsset =
    initialAssetResult && initialAssetResult.isOk() ? initialAssetResult.value : null;
  const fallbackBranchId =
    tenant.branchId ??
    (branchesResult && branchesResult.isOk() ? branchesResult.value[0]?.id : undefined);

  return (
    <ReportIssueClient
      defaultBranchId={fallbackBranchId}
      initialAsset={initialAsset}
    />
  );
}
