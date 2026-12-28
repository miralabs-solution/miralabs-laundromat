'use client';

import imageCompression from 'browser-image-compression';
import { CheckCircle2, FileText, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Asset } from '@laundro/mod-asset';
import type { DocumentType } from '@laundro/mod-docs';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { localizeAdminError } from '@/lib/admin-errors';
import { uploadAdminFile, validateAdminUploadSize } from '@/lib/admin-upload';
import { useI18n } from '@/lib/i18n/client';
import {
  createDocumentAction,
  deleteDocumentAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};
/** Radix Select forbids an empty item value, so "branch-level" needs a sentinel. */
const BRANCH_LEVEL_VALUE = '__branch_level__';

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
  const [isPending, setIsPending] = useState(false);

  const handleDelete = async () => {
    setIsPending(true);
    try {
      const res = await deleteDocumentAction(documentId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ?? (isTh ? 'ลบเอกสารเรียบร้อยแล้ว' : 'Document deleted.')
        );
      }
    } catch {
      toast.error(
        isTh ? 'ไม่สามารถลบเอกสารได้ กรุณาลองใหม่' : 'Failed to delete document.'
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <ConfirmDialog
      destructive
      title={t.docs.deleteConfirmTitle}
      description={
        isTh
          ? `ต้องการลบ "${title}" ออกจากคลังเอกสารใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
          : `Delete "${title}" from the document vault? This action cannot be undone.`
      }
      confirmLabel={t.common.delete}
      cancelLabel={t.common.cancel}
      pending={isPending}
      onConfirm={handleDelete}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          aria-busy={isPending}
          className="border-error/30 text-error hover:bg-error-soft hover:text-error"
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
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const branchAssets = assets.filter((a) => a.branchId === branchId);

  const clearUploadedFile = () => {
    setFileKey('');
    setUploadedFileName(null);
    setUploadError(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
    if (state.success) {
      setTitle('');
      setExpiresAt('');
      setAssetId('');
      clearUploadedFile();
      toast.success(state.success);
    }
  }, [state]);

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    setAssetId('');
    clearUploadedFile();
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    const isImage = file.type.startsWith('image/');
    if (!isImage) {
      const sizeError = validateAdminUploadSize(file.size, locale);
      if (sizeError) {
        clearUploadedFile();
        setUploadError(sizeError);
        toast.error(sizeError);
        return;
      }
    }

    setUploading(true);
    try {
      let fileToUpload: Blob = file;
      let filename = file.name;

      if (isImage) {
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
        translateError: localizeAdminError,
      });
      setFileKey(uploadedKey);
      setUploadedFileName(file.name);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return isImage ? URL.createObjectURL(fileToUpload) : null;
      });
    } catch (err) {
      clearUploadedFile();
      const msg =
        err instanceof Error
          ? err.message
          : localizeAdminError(err, locale);
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.docs.uploadTitle}</h2>

      <form action={dispatch} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="fileKey" value={fileKey} />

        <div>
          <label
            htmlFor="doc-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.branch} *
          </label>
          <Select
            name="branchId"
            required
            value={branchId}
            onValueChange={handleBranchChange}
          >
            <SelectTrigger id="doc-branch">
              <SelectValue placeholder={t.common.branch} />
            </SelectTrigger>
            <SelectContent>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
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
            name="docType"
            value={docType}
            onValueChange={(value) => setDocType(value as DocumentType)}
          >
            <SelectTrigger id="doc-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_TYPE_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  {t.docs.types[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label
            htmlFor="doc-asset"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.docs.linkedAsset}
          </label>
          <input type="hidden" name="assetId" value={assetId} />
          <Select
            value={assetId || BRANCH_LEVEL_VALUE}
            onValueChange={(value) =>
              setAssetId(value === BRANCH_LEVEL_VALUE ? '' : value)
            }
          >
            <SelectTrigger id="doc-asset">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={BRANCH_LEVEL_VALUE}>
                {t.docs.branchLevelOption}
              </SelectItem>
              {branchAssets.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </SelectItem>
              ))}
            </SelectContent>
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
            placeholder={t.docs.docTitlePlaceholder}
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
            <div className="mt-2 flex items-center gap-2.5 rounded-md border border-border bg-success-soft p-2">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={uploadedFileName ?? t.docs.fileLabel}
                  className="size-10 shrink-0 rounded object-cover"
                />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded bg-paper text-primary">
                  <FileText className="size-5" strokeWidth={2} aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-1 text-caption font-semibold text-success">
                  <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
                  {t.docs.fileUploaded}
                </p>
                {uploadedFileName && (
                  <p className="truncate text-caption text-muted-foreground">
                    {uploadedFileName}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={clearUploadedFile}
                aria-label={t.docs.removeFile}
                className="size-11"
              >
                <X className="size-4" strokeWidth={2} aria-hidden />
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-end gap-2">
          {(state.error || uploadError) && (
            <Alert tone="error">{state.error ?? uploadError}</Alert>
          )}
          <Button
            type="submit"
            disabled={isPending || uploading || !fileKey}
            aria-busy={isPending || uploading}
            aria-describedby={!fileKey ? 'doc-upload-first-hint' : undefined}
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
          {!fileKey && !uploading && (
            <p id="doc-upload-first-hint" className="text-caption text-muted-foreground">
              {t.docs.uploadFirstHint}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
