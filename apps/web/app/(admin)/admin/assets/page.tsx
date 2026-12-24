import Link from 'next/link';
import { container } from '@/lib/container';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AssetCard, CreateAssetForm } from './asset-forms';

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const ctx = await requireTenantContextOrRedirect();
  const { branchId } = await searchParams;

  const [branchesResult, assetsResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.asset.listAssets(ctx, branchId ? { branchId } : undefined),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const assets = assetsResult.isOk() ? assetsResult.value : [];
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const selectedBranch = branchId ? branchMap.get(branchId) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            Asset Registry
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
            Machines &amp; Equipment
          </h1>
          <p className="mt-1 text-sm text-[#646B73]">
            Track washers, dryers, coin changers, warranty dates, and machine status.
          </p>
        </div>

        {selectedBranch && (
          <Link
            href={`/admin/branches/${selectedBranch.id}/qr-print`}
            className="rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
          >
            Print QR Sheet ({selectedBranch.name})
          </Link>
        )}
      </div>

      {branches.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#2D3136]">Create a branch first</p>
          <p className="mt-1 text-xs text-[#646B73]">
            Assets must be assigned to a branch before they can be registered.
          </p>
          <Link
            href="/admin/branches"
            className="mt-4 inline-block rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white hover:bg-[#315C5A]"
          >
            Go to Branch Management
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/assets"
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                !branchId
                  ? 'bg-[#2D3136] text-white'
                  : 'border border-[#E6E5E0] bg-white text-[#646B73] hover:text-[#2D3136]'
              }`}
            >
              All Branches
            </Link>
            {branches.map((b) => (
              <Link
                key={b.id}
                href={`/admin/assets?branchId=${b.id}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  branchId === b.id
                    ? 'bg-[#2D3136] text-white'
                    : 'border border-[#E6E5E0] bg-white text-[#646B73] hover:text-[#2D3136]'
                }`}
              >
                {b.name}
              </Link>
            ))}
          </div>

          <CreateAssetForm branches={branches} defaultBranchId={branchId} />

          <section className="space-y-3">
            {assets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DCDCD5] bg-white/70 p-10 text-center">
                <p className="text-sm font-medium text-[#2D3136]">No machines registered</p>
                <p className="mt-1 text-xs text-[#646B73]">
                  Use the form above to add washers, dryers, or other store equipment.
                </p>
              </div>
            ) : (
              assets.map((asset) => (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  branchName={branchMap.get(asset.branchId)?.name ?? 'Unknown Branch'}
                />
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
