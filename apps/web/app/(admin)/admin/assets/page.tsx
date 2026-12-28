import { Printer } from 'lucide-react';
import Link from 'next/link';
import type { AssetCategory, AssetStatus } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AssetFilters } from './asset-filters';
import { AddAssetButton, AddFirstAssetButton, AssetCard } from './asset-forms';

const ASSET_CATEGORIES: AssetCategory[] = [
  'washer',
  'dryer',
  'coin_changer',
  'vending',
  'cctv',
  'other',
];
const ASSET_STATUSES: AssetStatus[] = ['active', 'maintenance', 'retired'];

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; category?: string; status?: string }>;
}) {
  const [{ branchId, category: rawCategory, status: rawStatus }, { locale, t }] =
    await Promise.all([searchParams, getServerI18n()]);

  const category = ASSET_CATEGORIES.includes(rawCategory as AssetCategory)
    ? (rawCategory as AssetCategory)
    : undefined;
  const status = ASSET_STATUSES.includes(rawStatus as AssetStatus)
    ? (rawStatus as AssetStatus)
    : undefined;

  const currentQuery = new URLSearchParams();
  if (branchId) currentQuery.set('branchId', branchId);
  if (category) currentQuery.set('category', category);
  if (status) currentQuery.set('status', status);
  const nextPath = currentQuery.toString()
    ? `/admin/assets?${currentQuery.toString()}`
    : '/admin/assets';

  const branchHref = (nextBranchId?: string) => {
    const params = new URLSearchParams();
    if (nextBranchId) params.set('branchId', nextBranchId);
    if (category) params.set('category', category);
    if (status) params.set('status', status);
    const query = params.toString();
    return query ? `/admin/assets?${query}` : '/admin/assets';
  };
  const ctx = await requireTenantContextOrRedirect(nextPath);
  const canManageAssets = ctx.role === 'owner' || ctx.role === 'manager';
  const isTh = locale === 'th';

  const [branchesResult, assetsResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.asset.listAssets(ctx, {
      ...(branchId ? { branchId } : {}),
      ...(category ? { category } : {}),
      ...(status ? { status } : {}),
    }),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const assets = assetsResult.isOk() ? assetsResult.value : [];
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const selectedBranch = branchId ? branchMap.get(branchId) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.assets}</p>
          <h1 className="mt-1 text-title text-foreground">{t.assets.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">{t.assets.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {assetsResult.isOk() && assets.length > 0 && (
            <span className="rounded-full bg-muted px-3 py-1 text-caption font-semibold text-muted-foreground">
              {assets.length} {t.assets.assetCount}
            </span>
          )}
          {selectedBranch && (
            <Link
              href={`/admin/branches/${selectedBranch.id}/qr-print`}
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              <Printer className="size-4" strokeWidth={2} aria-hidden />
              {t.assets.printBranchQr} ({selectedBranch.name})
            </Link>
          )}
          {canManageAssets && branches.length > 0 && (
            <AddAssetButton branches={branches} defaultBranchId={branchId} />
          )}
        </div>
      </div>

      {branchesResult.isErr() ? (
        <Alert tone="error">
          {isTh
            ? 'ไม่สามารถโหลดข้อมูลสาขาได้ กรุณาลองใหม่อีกครั้ง'
            : branchesResult.error.message}
        </Alert>
      ) : branches.length === 0 ? (
        <Card className="text-center">
          <p className="text-body font-semibold text-foreground">
            {t.branches.noBranchesYet}
          </p>
          {canManageAssets && (
            <Link
              href="/admin/branches"
              className={buttonClasses({ variant: 'default', size: 'sm', className: 'mt-4' })}
            >
              {t.branches.title}
            </Link>
          )}
        </Card>
      ) : (
        <>
          <nav
            aria-label={t.common.branch}
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href={branchHref()}
              aria-current={!branchId ? 'page' : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                !branchId
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {t.common.allBranches}
            </Link>
            {branches.map((b) => (
              <Link
                key={b.id}
                href={branchHref(b.id)}
                aria-current={branchId === b.id ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                  branchId === b.id
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {b.name}
              </Link>
            ))}
          </nav>

          <AssetFilters branchId={branchId} category={category} status={status} />

          {!canManageAssets && (
            <Alert
              tone="info"
              title={isTh ? 'โหมดดูข้อมูลอย่างเดียว' : 'Read-only view'}
            >
              {isTh
                ? 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเพิ่ม แก้ไข หรือลบเครื่องและอุปกรณ์ได้'
                : 'Only owners or managers can add, edit, or delete machines and assets.'}
            </Alert>
          )}

          {assetsResult.isErr() ? (
            <Alert tone="error">
              {isTh
                ? 'ไม่สามารถโหลดรายการเครื่องและอุปกรณ์ได้ กรุณาลองใหม่อีกครั้ง'
                : assetsResult.error.message}
            </Alert>
          ) : (
            <section>
              {assets.length === 0 ? (
                <Card className="border-dashed text-center">
                  <p className="text-body font-semibold text-foreground">
                    {category || status ? t.assets.noAssetsMatchFilter : t.assets.noAssets}
                  </p>
                  {canManageAssets && !category && !status && (
                    <AddFirstAssetButton branches={branches} defaultBranchId={branchId} />
                  )}
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {assets.map((asset) => (
                    <AssetCard
                      key={asset.id}
                      asset={asset}
                      branchName={branchMap.get(asset.branchId)?.name ?? t.common.branch}
                      branches={branches}
                      canEdit={canManageAssets}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
