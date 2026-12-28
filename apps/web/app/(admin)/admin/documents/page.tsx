import { ExternalLink, FileText, X } from 'lucide-react';
import Link from 'next/link';
import type { DocumentType } from '@laundro/mod-docs';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { formatDate } from '@/lib/format';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import {
  DeleteDocumentButton,
  UploadDocumentButton,
  UploadFirstDocumentButton,
} from './docs-forms';

const VALID_DOC_TYPES = new Set<DocumentType>([
  'warranty',
  'manual',
  'lease',
  'receipt',
  'utility_bill',
  'other',
]);

function buildDocsHref(docType?: DocumentType, assetId?: string): string {
  const params = new URLSearchParams();
  if (docType) params.set('docType', docType);
  if (assetId) params.set('assetId', assetId);
  const qs = params.toString();
  return qs ? `/admin/documents?${qs}` : '/admin/documents';
}

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ docType?: string; assetId?: string }>;
}) {
  const [{ docType, assetId }, { locale, t }] = await Promise.all([
    searchParams,
    getServerI18n(),
  ]);
  const activeType =
    docType && VALID_DOC_TYPES.has(docType as DocumentType)
      ? (docType as DocumentType)
      : undefined;

  const ctx = await requireTenantContextOrRedirect(buildDocsHref(activeType, assetId));
  const isTh = locale === 'th';

  const docTypeTabs: Array<{ value?: DocumentType; label: string }> = [
    { value: undefined, label: t.common.all },
    { value: 'lease', label: t.docs.types.lease },
    { value: 'warranty', label: t.docs.types.warranty },
    { value: 'manual', label: t.docs.types.manual },
    { value: 'utility_bill', label: t.docs.types.utility_bill },
    { value: 'receipt', label: t.docs.types.receipt },
    { value: 'other', label: t.docs.types.other },
  ];

  const [branchesResult, assetsResult, docsResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.asset.listAssets(ctx),
    container.docs.listDocuments(ctx, {
      ...(activeType ? { docType: activeType } : {}),
      ...(assetId ? { assetId } : {}),
    }),
  ]);

  const forbidden =
    docsResult.isErr() && docsResult.error.code === 'FORBIDDEN';
  const canManageDocs = ctx.role === 'owner' || ctx.role === 'manager';

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const assets = assetsResult.isOk() ? assetsResult.value : [];
  const rawDocs = docsResult.isOk() ? docsResult.value : [];
  const filteredAsset = assetId ? assets.find((a) => a.id === assetId) : undefined;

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.documents}</p>
          <h1 className="mt-1 text-title text-foreground">{t.docs.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">{t.docs.subtitle}</p>
        </div>

        {!forbidden && canManageDocs && branches.length > 0 && (
          <UploadDocumentButton branches={branches} assets={assets} />
        )}
      </div>

      {forbidden ? (
        <Alert
          tone="warning"
          title={isTh ? 'ไม่มีสิทธิ์เข้าถึงคลังเอกสาร' : 'Permission required'}
        >
          {isTh
            ? 'บัญชีของคุณไม่มีสิทธิ์เข้าถึงเอกสารในคลังนี้'
            : 'Your account does not have permission to access this document vault.'}
        </Alert>
      ) : (
        <>
          {branchesResult.isErr() ? (
            <Alert tone="error">
              {isTh
                ? 'ไม่สามารถโหลดรายการสาขาได้ กรุณาลองใหม่อีกครั้ง'
                : branchesResult.error.message}
            </Alert>
          ) : canManageDocs && branches.length === 0 ? (
            <Card className="text-center">
              <p className="text-body font-semibold text-foreground">
                {t.branches.noBranchesYet}
              </p>
              <Link
                href="/admin/branches"
                className={buttonClasses({ variant: 'default', size: 'sm', className: 'mt-4' })}
              >
                {t.branches.title}
              </Link>
            </Card>
          ) : null}

          {/* Filter Bar */}
          <nav
            aria-label={t.docs.docType}
            className="flex flex-wrap items-center gap-2"
          >
            {docTypeTabs.map((tab) => {
              const isCurrent = activeType === tab.value;
              const href = buildDocsHref(tab.value, assetId);
              return (
                <Link
                  key={tab.value ?? 'all'}
                  href={href}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                    isCurrent
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}

            {assetId && (
              <Link
                href={buildDocsHref(activeType, undefined)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary bg-ice px-3.5 text-supporting font-semibold text-primary-strong hover:bg-ice/80"
              >
                <span>
                  {filteredAsset
                    ? `${filteredAsset.code} — ${filteredAsset.name}`
                    : t.docs.linkedAsset}
                </span>
                <X className="size-4" strokeWidth={2} aria-hidden />
              </Link>
            )}
          </nav>

          {/* Document List */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-section text-foreground">{t.docs.listTitle}</h2>
              {docs.length > 0 && (
                <span className="rounded-full bg-muted px-3 py-1 text-caption font-semibold text-muted-foreground">
                  {docs.length} {t.docs.docCount}
                </span>
              )}
            </div>
            {docsResult.isErr() ? (
              <Alert tone="error" className="mt-4">
                {isTh
                  ? 'ไม่สามารถโหลดรายการเอกสารได้ กรุณาลองใหม่อีกครั้ง'
                  : docsResult.error.message}
              </Alert>
            ) : docs.length === 0 ? (
              <div className="mt-4">
                <p className="text-supporting text-muted-foreground">
                  {activeType || assetId ? t.docs.noDocsMatchFilter : t.docs.noDocs}
                </p>
                {canManageDocs && branches.length > 0 && !activeType && !assetId && (
                  <UploadFirstDocumentButton branches={branches} assets={assets} />
                )}
              </div>
            ) : (
              <div className="mt-4 divide-y divide-border">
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
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          aria-hidden
                          className={`mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md ${
                            isExpired
                              ? 'bg-error-soft text-error'
                              : isExpiringSoon
                                ? 'bg-warning-soft text-warning'
                                : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          <FileText className="size-4" strokeWidth={2} />
                        </span>

                        <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-neutral-soft px-2.5 py-0.5 text-caption font-semibold text-neutral">
                            {typeLabel}
                          </span>
                          <p className="text-body font-semibold text-foreground">{doc.title}</p>
                          {isExpired && (
                            <StatusBadge
                              status={{
                                label: t.dashboard.expired,
                                tone: 'error',
                                icon: 'error',
                              }}
                            />
                          )}
                          {isExpiringSoon && (
                            <StatusBadge
                              status={{
                                label: t.docs.expiringSoon,
                                tone: 'warning',
                                icon: 'alert',
                              }}
                            />
                          )}
                        </div>
                        <p className="mt-1 text-caption text-muted-foreground">
                          {doc.branchName}
                          {doc.assetCode ? ` • ${doc.assetCode} (${doc.assetName})` : ''}
                          {doc.expiresAt
                            ? ` • ${t.dashboard.expiresOn} ${formatDate(doc.expiresAt, locale)}`
                            : ''}
                        </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {doc.signedUrl && (
                          <a
                            href={doc.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonClasses({ variant: 'outline', size: 'sm' })}
                          >
                            <ExternalLink className="size-4" strokeWidth={2} aria-hidden />
                            {t.docs.openFile}
                          </a>
                        )}
                        {canManageDocs && (
                          <DeleteDocumentButton documentId={doc.id} title={doc.title} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
