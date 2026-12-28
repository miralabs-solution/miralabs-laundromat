import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getAppBaseUrl } from '@/lib/app-url';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { RegenerateQrButton } from '../../branch-forms';
import { PrintSheetButton } from './print-button';

async function makeQrDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    width: 240,
    margin: 1,
    color: {
      dark: '#15304B',
      light: '#FFFFFF',
    },
  });
}

export default async function BranchQrPrintPage({
  params,
}: {
  params: Promise<{ branchId: string }>;
}) {
  const [{ branchId }, { locale, t }, baseUrl] = await Promise.all([
    params,
    getServerI18n(),
    getAppBaseUrl(),
  ]);
  const ctx = await requireTenantContextOrRedirect(`/admin/branches/${branchId}/qr-print`);
  const isTh = locale === 'th';

  const [branchResult, assetsResult] = await Promise.all([
    container.org.getBranchById(ctx, branchId),
    container.asset.listAssets(ctx, { branchId }),
  ]);

  if (branchResult.isErr()) {
    notFound();
  }

  const branch = branchResult.value;
  const assets = assetsResult.isOk() ? assetsResult.value : [];
  const canManageBranches = ctx.role === 'owner' || ctx.role === 'manager';

  const branchCheckinUrl = `${baseUrl}/maid/checkin?token=${encodeURIComponent(
    branch.checkinQrToken
  )}`;
  const branchQrDataUrl = await makeQrDataUrl(branchCheckinUrl);

  const assetStickers = await Promise.all(
    assets.map(async (asset) => {
      const reportUrl = `${baseUrl}/maid/report?token=${encodeURIComponent(asset.qrToken)}`;
      const qrDataUrl = await makeQrDataUrl(reportUrl);
      return { asset, qrDataUrl };
    })
  );

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <p className="text-caption font-semibold text-primary-strong">
            {t.branches.qrPrintTitle}
          </p>
          <h1 className="mt-1 text-title text-foreground">{branch.name}</h1>
          <p className="mt-0.5 text-supporting text-muted-foreground">
            {t.branches.qrPrintSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/branches"
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
            {t.branches.backToBranches}
          </Link>
          <Link
            href={`/admin/assets?branchId=${branch.id}`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            {t.branches.manageAssets}
          </Link>
          <PrintSheetButton />
          {canManageBranches && (
            <RegenerateQrButton branchId={branch.id} branchName={branch.name} />
          )}
        </div>
      </Card>

      {assetsResult.isErr() && (
        <Alert tone="error" className="print:hidden">
          {isTh
            ? 'ไม่สามารถโหลดรายการเครื่องของสาขานี้ได้ แสดงเฉพาะ QR เช็กอินประจำสาขา'
            : assetsResult.error.message}
        </Alert>
      )}

      {assetsResult.isOk() && assetStickers.length === 0 && (
        <Alert tone="info" className="print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{t.branches.noAssetsInBranch}</span>
            <Link
              href={`/admin/assets?branchId=${branch.id}`}
              className="font-semibold underline"
            >
              {t.branches.manageAssets}
            </Link>
          </div>
        </Alert>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2.5">
        {/* Branch Check-in QR Sticker */}
        <div className="flex break-inside-avoid flex-col items-center justify-between rounded-lg border-2 border-dashed border-primary bg-paper p-5 text-center print:rounded-none print:border print:border-dashed print:border-foreground print:p-3">
          <div className="w-full border-b border-border pb-2.5 print:pb-1.5">
            <span className="inline-block rounded-full bg-info-soft px-2.5 py-0.5 text-caption font-semibold text-info">
              {t.branches.branchCheckInQr}
            </span>
            <h2 className="mt-1.5 truncate text-section text-foreground print:text-body">
              {branch.name}
            </h2>
          </div>

          <div className="my-4 print:my-2.5">
            <img
              src={branchQrDataUrl}
              alt={`${t.branches.checkInQrAlt} ${branch.name}`}
              width={180}
              height={180}
              className="mx-auto h-44 w-44 print:h-32 print:w-32"
            />
          </div>

          <div className="w-full border-t border-border pt-2.5 print:pt-1.5">
            <p className="text-caption font-semibold text-foreground">
              {t.branches.scanToCheckIn}
            </p>
            <p className="mt-0.5 font-mono text-caption text-muted-foreground">
              {t.branches.tokenLabel}: {branch.checkinQrToken.slice(0, 12).toUpperCase()}
            </p>
          </div>
        </div>

        {/* Machine Asset QR Stickers */}
        {assetStickers.map(({ asset, qrDataUrl }) => {
          const catLabel =
            t.assets.categories[asset.category as keyof typeof t.assets.categories] ??
            asset.category.replace('_', ' ');
          return (
            <div
              key={asset.id}
              className="flex break-inside-avoid flex-col items-center justify-between rounded-lg border border-dashed border-input bg-paper p-5 text-center print:rounded-none print:border print:border-dashed print:border-foreground print:p-3"
            >
              <div className="w-full border-b border-border pb-2.5 print:pb-1.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="rounded-md bg-foreground px-2 py-0.5 font-mono text-caption font-semibold text-paper">
                    {asset.code}
                  </span>
                  <span className="text-caption font-semibold text-muted-foreground">
                    {catLabel}
                  </span>
                </div>
                <h2 className="mt-1.5 truncate text-body font-semibold text-foreground print:text-supporting">
                  {asset.name}
                </h2>
              </div>

              <div className="my-4 print:my-2.5">
                <img
                  src={qrDataUrl}
                  alt={`${t.branches.assetQrAlt} ${asset.code}`}
                  width={180}
                  height={180}
                  className="mx-auto h-44 w-44 print:h-32 print:w-32"
                />
              </div>

              <div className="w-full border-t border-border pt-2.5 print:pt-1.5">
                <p className="text-caption font-semibold text-foreground">
                  {t.branches.scanToReport}
                </p>
                <p className="mt-0.5 truncate text-caption text-muted-foreground">
                  {branch.name}
                  {asset.brand ? ` • ${asset.brand}` : ''}
                </p>
                <p className="mt-0.5 font-mono text-caption text-muted-foreground">
                  {t.branches.tokenLabel}: {asset.qrToken.slice(0, 12).toUpperCase()}
                </p>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
