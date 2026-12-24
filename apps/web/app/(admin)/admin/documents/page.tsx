import Link from 'next/link';
import type { DocumentType } from '@laundro/mod-docs';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { deleteDocumentAction } from '../actions';
import { UploadDocumentForm } from './docs-forms';

const VALID_DOC_TYPES = new Set<DocumentType>([
  'warranty',
  'manual',
  'lease',
  'receipt',
  'utility_bill',
  'other',
]);

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ docType?: string; assetId?: string }>;
}) {
  const [ctx, { docType, assetId }, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    searchParams,
    getServerI18n(),
  ]);

  const docTypeTabs: Array<{ value?: DocumentType; label: string }> = [
    { value: undefined, label: t.common.all },
    { value: 'lease', label: t.docs.types.lease },
    { value: 'warranty', label: t.docs.types.warranty },
    { value: 'manual', label: t.docs.types.manual },
    { value: 'utility_bill', label: t.docs.types.utility_bill },
    { value: 'receipt', label: t.docs.types.receipt },
    { value: 'other', label: t.docs.types.other },
  ];

  const activeType =
    docType && VALID_DOC_TYPES.has(docType as DocumentType)
      ? (docType as DocumentType)
      : undefined;

  const [branchesResult, assetsResult, docsResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.asset.listAssets(ctx),
    container.docs.listDocuments(ctx, {
      ...(activeType ? { docType: activeType } : {}),
      ...(assetId ? { assetId } : {}),
    }),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const assets = assetsResult.isOk() ? assetsResult.value : [];
  const rawDocs = docsResult.isOk() ? docsResult.value : [];

  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  const docs = await Promise.all(
    rawDocs.map(async (doc) => {
      const signedUrl = await container
        .scopedStorage(ctx.orgId)
        .getSignedUrl('shop-media', doc.fileKey, 3600)
        .catch(() => null);
      return { ...doc, signedUrl };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          {t.nav.documents}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          {t.docs.title}
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">{t.docs.subtitle}</p>
      </div>

      {branches.length > 0 && (
        <UploadDocumentForm branches={branches} assets={assets} />
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {docTypeTabs.map((tab) => {
          const isCurrent = activeType === tab.value;
          const href = tab.value
            ? `/admin/documents?docType=${tab.value}`
            : '/admin/documents';
          return (
            <Link
              key={tab.value ?? 'all'}
              href={href}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                isCurrent
                  ? 'bg-[#2D3136] text-white'
                  : 'border border-[#E6E5E0] bg-white text-[#646B73] hover:text-[#2D3136]'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Document List */}
      <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#2D3136]">{t.docs.title}</h2>
        {docs.length === 0 ? (
          <p className="mt-4 text-sm text-[#646B73]">{t.docs.noDocs}</p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEFEA]">
            {docs.map((doc) => {
              const expTime = doc.expiresAt?.getTime();
              const isExpired = expTime !== undefined && expTime < now;
              const isExpiringSoon =
                expTime !== undefined && expTime >= now && expTime <= now + thirtyDaysMs;
              const typeLabel =
                t.docs.types[doc.docType as keyof typeof t.docs.types] ??
                doc.docType.replace('_', ' ');

              return (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#F2F2EE] px-2 py-0.5 text-[11px] font-medium text-[#2D3136]">
                        {typeLabel}
                      </span>
                      <p className="text-sm font-semibold text-[#2D3136]">{doc.title}</p>
                      {isExpired && (
                        <span className="rounded-full bg-[#F9E1E1] px-2.5 py-0.5 text-[11px] font-medium text-[#8F2B2B]">
                          {t.dashboard.expired}
                        </span>
                      )}
                      {isExpiringSoon && (
                        <span className="rounded-full bg-[#FBF3E4] px-2.5 py-0.5 text-[11px] font-medium text-[#8C6126]">
                          {locale === 'th' ? 'ใกล้หมดอายุ' : 'Expiring Soon'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#646B73]">
                      {doc.branchName}
                      {doc.assetCode ? ` • ${doc.assetCode} (${doc.assetName})` : ''}
                      {doc.expiresAt
                        ? ` • ${t.dashboard.expiresOn} ${doc.expiresAt.toISOString().slice(0, 10)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {doc.signedUrl && (
                      <a
                        href={doc.signedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#2D3136] hover:bg-[#F2F2EE]"
                      >
                        {t.docs.openFile}
                      </a>
                    )}
                    <form action={deleteDocumentAction}>
                      <input type="hidden" name="documentId" value={doc.id} />
                      <button
                        type="submit"
                        className="text-xs font-medium text-[#9B4A4A] hover:underline"
                      >
                        {t.common.delete}
                      </button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
