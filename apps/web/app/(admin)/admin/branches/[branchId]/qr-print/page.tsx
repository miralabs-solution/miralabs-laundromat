import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { PrintSheetButton } from './print-button';

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
  /\/+$/,
  ''
);

async function makeQrDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    width: 240,
    margin: 1,
    color: {
      dark: '#1F2933',
      light: '#FFFFFF',
    },
  });
}

export default async function BranchQrPrintPage({
  params,
}: {
  params: Promise<{ branchId: string }>;
}) {
  const [ctx, { branchId }, { t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    params,
    getServerI18n(),
  ]);

  const [branchResult, assetsResult] = await Promise.all([
    container.org.getBranchById(ctx, branchId),
    container.asset.listAssets(ctx, { branchId }),
  ]);

  if (branchResult.isErr()) {
    notFound();
  }

  const branch = branchResult.value;
  const assets = assetsResult.isOk() ? assetsResult.value : [];

  const branchCheckinUrl = `${BASE_URL}/maid/checkin?token=${encodeURIComponent(
    branch.checkinQrToken
  )}`;
  const branchQrDataUrl = await makeQrDataUrl(branchCheckinUrl);

  const assetStickers = await Promise.all(
    assets.map(async (asset) => {
      const reportUrl = `${BASE_URL}/maid/report?token=${encodeURIComponent(asset.qrToken)}`;
      const qrDataUrl = await makeQrDataUrl(reportUrl);
      return { asset, qrDataUrl };
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs print:hidden">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {t.branches.qrPrintTitle}
          </p>
          <h1 className="mt-1 text-xl font-semibold text-[#2D3136]">{branch.name}</h1>
          <p className="mt-0.5 text-xs text-[#646B73]">{t.branches.qrPrintSubtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/branches"
            className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3.5 py-2 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            {t.branches.backToBranches}
          </Link>
          <Link
            href={`/admin/assets?branchId=${branch.id}`}
            className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3.5 py-2 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            {t.branches.manageAssets}
          </Link>
          <PrintSheetButton />
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-3">
        {/* Branch Check-in QR Sticker */}
        <div className="flex break-inside-avoid flex-col items-center justify-between rounded-xl border-2 border-dashed border-[#3B6E6C]/60 bg-white p-5 text-center print:rounded-none print:border print:border-dashed print:border-slate-500">
          <div className="w-full border-b border-[#EFEFEA] pb-2.5">
            <span className="inline-block rounded-full bg-[#E9F3F0] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#2D5A52] uppercase">
              {t.branches.branchCheckInQr}
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-[#2D3136]">
              {branch.name}
            </h2>
          </div>

          <div className="my-4">
            <img
              src={branchQrDataUrl}
              alt={`Check-in QR for ${branch.name}`}
              width={180}
              height={180}
              className="mx-auto h-44 w-44"
            />
          </div>

          <div className="w-full border-t border-[#EFEFEA] pt-2.5">
            <p className="text-[11px] font-medium text-[#2D3136]">
              {t.branches.scanToCheckIn}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-[#646B73]">
              TOKEN: {branch.checkinQrToken.slice(0, 12).toUpperCase()}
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
              className="flex break-inside-avoid flex-col items-center justify-between rounded-xl border border-dashed border-[#CFCFC7] bg-white p-5 text-center print:rounded-none print:border print:border-dashed print:border-slate-400"
            >
              <div className="w-full border-b border-[#EFEFEA] pb-2.5">
                <div className="flex items-center justify-center gap-2">
                  <span className="rounded bg-[#2D3136] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {asset.code}
                  </span>
                  <span className="text-[10px] font-medium tracking-wider text-[#646B73] uppercase">
                    {catLabel}
                  </span>
                </div>
                <h2 className="mt-1.5 text-sm font-semibold text-[#2D3136]">
                  {asset.name}
                </h2>
              </div>

              <div className="my-4">
                <img
                  src={qrDataUrl}
                  alt={`Asset QR for ${asset.code}`}
                  width={180}
                  height={180}
                  className="mx-auto h-44 w-44"
                />
              </div>

              <div className="w-full border-t border-[#EFEFEA] pt-2.5">
                <p className="text-[11px] font-medium text-[#2D3136]">
                  {t.branches.scanToReport}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[#646B73]">
                  {branch.name}
                  {asset.brand ? ` • ${asset.brand}` : ''}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#646B73]">
                  TOKEN: {asset.qrToken.slice(0, 12).toUpperCase()}
                </p>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
