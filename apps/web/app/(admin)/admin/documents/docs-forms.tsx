'use client';

import imageCompression from 'browser-image-compression';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { Asset } from '@laundro/mod-asset';
import type { DocumentType } from '@laundro/mod-docs';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { uploadAdminFile, validateAdminUploadSize } from '@/lib/admin-upload';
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
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      try {
        const res = await deleteDocumentAction(documentId);
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(isTh ? 'ลบเอกสารเรียบร้อยแล้ว' : 'Document deleted.');
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถลบเอกสารได้ กรุณาลองใหม่' : 'Failed to delete document.'
        );
      }
    });
  };

  return (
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
      onConfirm={handleDelete}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          aria-busy={isPending}
          className="text-error"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
          ) : (
            <Trash2 className="size-4" strokeWidth={2} aria-hidden />
          )}
          {t.common.delete}
        </Button>
      }
    />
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
  const [docType, setDocType] = useState<DocumentType>('warranty');
  const [assetId, setAssetId] = useState('');
  const [title, setTitle] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [fileKey, setFileKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const branchAssets = assets.filter((a) => a.branchId === branchId);

  useEffect(() => {
    if (state.success) {
      setTitle('');
      setExpiresAt('');
      setAssetId('');
      setFileKey('');
      setUploadError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.success(state.success);
    }
  }, [state]);

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    setAssetId('');
    setFileKey('');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      const sizeError = validateAdminUploadSize(file.size, locale);
      if (sizeError) {
        setUploadError(sizeError);
        setFileKey('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        return;
      }
    }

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

      const uploadedKey = await uploadAdminFile({
        file: fileToUpload,
        filename,
        branchId: branchId || branches[0]?.id || '',
        module: 'docs',
        locale,
      });
      setFileKey(uploadedKey);
    } catch (err) {
      setFileKey('');
      setUploadError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'อัปโหลดไฟล์ไม่สำเร็จ'
            : 'File upload failed.'
      );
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
            onChange={(e) => handleBranchChange(e.target.value)}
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
          <Select
            id="doc-type"
            name="docType"
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
          >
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
          <Select
            id="doc-asset"
            name="assetId"
            value={assetId}
            onChange={(e) => setAssetId(e.target.value)}
          >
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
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
          <Input
            id="doc-expiry"
            name="expiresAt"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="doc-file"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.fileLabel} *
          </label>
          <Input
            ref={fileInputRef}
            id="doc-file"
            type="file"
            accept="application/pdf,image/*"
            disabled={uploading || isPending}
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
            disabled={isPending || uploading || !fileKey}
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
