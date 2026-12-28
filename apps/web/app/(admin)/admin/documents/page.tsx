import { ExternalLink } from 'lucide-react';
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
import { DeleteDocumentButton, UploadDocumentForm } from './docs-forms';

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

  const forbidden =
    docsResult.isErr() && docsResult.error.code === 'FORBIDDEN';
  const canManageDocs = ctx.role === 'owner' || ctx.role === 'manager';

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
        <p className="text-caption font-semibold text-primary-strong">{t.nav.documents}</p>
        <h1 className="mt-1 text-title text-foreground">{t.docs.title}</h1>
        <p className="mt-1 text-supporting text-muted-foreground">{t.docs.subtitle}</p>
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
          {branchesResult.isErr() && (
            <Alert tone="error">
              {isTh
                ? 'ไม่สามารถโหลดรายการสาขาได้ กรุณาลองใหม่อีกครั้ง'
                : branchesResult.error.message}
            </Alert>
          )}

          {canManageDocs && branches.length > 0 && (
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
          </div>

          {/* Document List */}
          <Card>
            <h2 className="text-section text-foreground">{t.docs.title}</h2>
            {docsResult.isErr() ? (
              <Alert tone="error" className="mt-4">
                {isTh
                  ? 'ไม่สามารถโหลดรายการเอกสารได้ กรุณาลองใหม่อีกครั้ง'
                  : docsResult.error.message}
              </Alert>
            ) : docs.length === 0 ? (
              <p className="mt-4 text-supporting text-muted-foreground">{t.docs.noDocs}</p>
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
                      <div>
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
                                label: isTh ? 'ใกล้หมดอายุ' : 'Expiring Soon',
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

                      <div className="flex items-center gap-2">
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
