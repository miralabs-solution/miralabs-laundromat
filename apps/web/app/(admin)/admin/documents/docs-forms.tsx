'use client';

import imageCompression from 'browser-image-compression';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';
import type { Asset } from '@laundro/mod-asset';
import type { DocumentType } from '@laundro/mod-docs';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import {
  createDocumentAction,
  deleteDocumentAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

const DOC_TYPE_KEYS: DocumentType[] = [
  'lease',
  'warranty',
  'manual',
  'utility_bill',
  'receipt',
  'other',
];

export function DeleteDocumentButton({
  documentId,
  title,
}: {
  documentId: string;
  title: string;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={deleteDocumentAction}>
      <input type="hidden" name="documentId" value={documentId} />
      <ConfirmDialog
        destructive
        title={isTh ? 'ยืนยันลบเอกสารนี้?' : 'Delete this document?'}
        description={
          isTh
            ? `ต้องการลบ "${title}" ออกจากคลังเอกสารใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
            : `Delete "${title}" from the document vault? This action cannot be undone.`
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={() => formRef.current?.requestSubmit()}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-error">
            <Trash2 className="size-4" strokeWidth={2} aria-hidden />
            {t.common.delete}
          </Button>
        }
      />
    </form>
  );
}

export function UploadDocumentForm({
  branches,
  assets,
}: {
  branches: Branch[];
  assets: Asset[];
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [state, dispatch, isPending] = useActionState(
    createDocumentAction,
    INITIAL_STATE
  );
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [fileKey, setFileKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const branchAssets = assets.filter((a) => a.branchId === branchId);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      let fileToUpload: Blob = file;
      let filename = file.name;

      if (file.type.startsWith('image/')) {
        fileToUpload = await imageCompression(file, {
          maxSizeMB: 0.2,
          maxWidthOrHeight: 1280,
          useWebWorker: true,
          fileType: 'image/webp',
          initialQuality: 0.75,
        });
        filename = 'document.webp';
      }

      const form = new FormData();
      form.append('file', fileToUpload, filename);
      form.append('branchId', branchId || branches[0]?.id || '');
      form.append('module', 'docs');

      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const data = (await res.json()) as { fileKey?: string; error?: string };
      if (!res.ok || !data.fileKey) {
        throw new Error(data.error ?? 'File upload failed.');
      }
      setFileKey(data.fileKey);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.docs.uploadTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.docs.subtitle}</p>

      {(state.error || uploadError) && (
        <Alert tone="error" className="mt-4">
          {state.error ?? uploadError}
        </Alert>
      )}
      {state.success && (
        <Alert tone="success" className="mt-4">
          {state.success}
        </Alert>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="fileKey" value={fileKey} />

        <div>
          <label
            htmlFor="doc-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.branch} *
          </label>
          <Select
            id="doc-branch"
            name="branchId"
            required
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="doc-type"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.docType} *
          </label>
          <Select id="doc-type" name="docType" defaultValue="warranty">
            {DOC_TYPE_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.docs.types[key]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="doc-asset"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.linkedAsset}
          </label>
          <Select id="doc-asset" name="assetId" defaultValue="">
            <option value="">{isTh ? 'ไม่ระบุ (ระดับสาขา)' : 'None (Branch-level)'}</option>
            {branchAssets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} — {a.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="doc-title"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.docTitle} *
          </label>
          <Input
            id="doc-title"
            name="title"
            type="text"
            required
            placeholder={
              isTh
                ? 'เช่น สัญญาเช่าร้าน สาขาสุขุมวิท 71 (2568-2571)'
                : 'Sukhumvit 71 Shop Lease Agreement (2025-2028)'
            }
          />
        </div>

        <div>
          <label
            htmlFor="doc-expiry"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.expiresAt}
          </label>
          <Input id="doc-expiry" name="expiresAt" type="date" />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="doc-file"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.fileLabel} *
          </label>
          <Input
            id="doc-file"
            type="file"
            accept="application/pdf,image/*"
            disabled={uploading}
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
            className="py-2.5 text-supporting"
          />
          {fileKey && (
            <p className="mt-1 text-caption font-semibold text-success">
              {isTh ? 'อัปโหลดไฟล์เรียบร้อย ✓' : 'File uploaded to private vault ✓'}
            </p>
          )}
        </div>

        <div className="flex items-end">
          <Button
            type="submit"
            disabled={uploading || !fileKey}
            aria-busy={isPending || uploading}
            className="w-full"
          >
            {isPending || uploading ? (
              <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <Upload className="size-5" strokeWidth={2} aria-hidden />
            )}
            {uploading
              ? t.common.pleaseWait
              : isPending
                ? t.common.saving
                : t.docs.uploadButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}
