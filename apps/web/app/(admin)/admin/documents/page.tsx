import Link from 'next/link';
import type { DocumentType } from '@laundro/mod-docs';
import { container } from '@/lib/container';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { deleteDocumentAction } from '../actions';
import { UploadDocumentForm } from './docs-forms';

const DOC_TYPE_TABS: Array<{ value?: DocumentType; label: string }> = [
  { value: undefined, label: 'All' },
  { value: 'lease', label: 'Lease' },
  { value: 'warranty', label: 'Warranty' },
  { value: 'manual', label: 'Manual' },
  { value: 'utility_bill', label: 'Utility Bill' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'other', label: 'Other' },
];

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
  const ctx = await requireTenantContextOrRedirect();
  const { docType, assetId } = await searchParams;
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
          Document Vault
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          Contracts, Warranties &amp; Manuals
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          Private tenant-isolated storage with expiry tracking and temporary signed URLs.
        </p>
      </div>

      {branches.length > 0 && (
        <UploadDocumentForm branches={branches} assets={assets} />
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {DOC_TYPE_TABS.map((tab) => {
          const isCurrent = activeType === tab.value;
          const href = tab.value
            ? `/admin/documents?docType=${tab.value}`
            : '/admin/documents';
          return (
            <Link
              key={tab.label}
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
        <h2 className="text-base font-semibold text-[#2D3136]">Stored Documents</h2>
        {docs.length === 0 ? (
          <p className="mt-4 text-sm text-[#646B73]">
            No documents match the selected filter.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEFEA]">
            {docs.map((doc) => {
              const expTime = doc.expiresAt?.getTime();
              const isExpired = expTime !== undefined && expTime < now;
              const isExpiringSoon =
                expTime !== undefined && expTime >= now && expTime <= now + thirtyDaysMs;

              return (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#F2F2EE] px-2 py-0.5 text-[11px] font-medium capitalize text-[#2D3136]">
                        {doc.docType.replace('_', ' ')}
                      </span>
                      <p className="text-sm font-semibold text-[#2D3136]">{doc.title}</p>
                      {isExpired && (
                        <span className="rounded-full bg-[#F9E1E1] px-2.5 py-0.5 text-[11px] font-medium text-[#8F2B2B]">
                          Expired
                        </span>
                      )}
                      {isExpiringSoon && (
                        <span className="rounded-full bg-[#FBF3E4] px-2.5 py-0.5 text-[11px] font-medium text-[#8C6126]">
                          Expiring Soon
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#646B73]">
                      {doc.branchName}
                      {doc.assetCode ? ` • ${doc.assetCode} (${doc.assetName})` : ''}
                      {doc.expiresAt
                        ? ` • Expires ${doc.expiresAt.toISOString().slice(0, 10)}`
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
                        View File
                      </a>
                    )}
                    <form action={deleteDocumentAction}>
                      <input type="hidden" name="documentId" value={doc.id} />
                      <button
                        type="submit"
                        className="text-xs font-medium text-[#9B4A4A] hover:underline"
                      >
                        Delete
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
