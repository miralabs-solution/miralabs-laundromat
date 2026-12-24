'use client';

import imageCompression from 'browser-image-compression';
import { useActionState, useState } from 'react';
import type { Asset } from '@laundro/mod-asset';
import type { DocumentType } from '@laundro/mod-docs';
import type { Branch } from '@laundro/mod-org';
import { useI18n } from '@/lib/i18n/client';
import { createDocumentAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};

const DOC_TYPE_KEYS: DocumentType[] = [
  'lease',
  'warranty',
  'manual',
  'utility_bill',
  'receipt',
  'other',
];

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
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">{t.docs.uploadTitle}</h2>
      <p className="mt-0.5 text-xs text-[#646B73]">{t.docs.subtitle}</p>

      {(state.error || uploadError) && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2.5 text-sm text-[#8F3B3B]">
          {state.error ?? uploadError}
        </div>
      )}
      {state.success && (
        <div className="mt-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-2.5 text-sm text-[#2D5A52]">
          {state.success}
        </div>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="fileKey" value={fileKey} />

        <div>
          <label htmlFor="doc-branch" className="block text-xs font-medium text-[#646B73]">
            {t.common.branch} *
          </label>
          <select
            id="doc-branch"
            name="branchId"
            required
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="doc-type" className="block text-xs font-medium text-[#646B73]">
            {t.docs.docType} *
          </label>
          <select
            id="doc-type"
            name="docType"
            defaultValue="warranty"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            {DOC_TYPE_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.docs.types[key]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="doc-asset" className="block text-xs font-medium text-[#646B73]">
            {t.docs.linkedAsset}
          </label>
          <select
            id="doc-asset"
            name="assetId"
            defaultValue=""
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="">{locale === 'th' ? 'ไม่ระบุ (ระดับสาขา)' : 'None (Branch-level)'}</option>
            {branchAssets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} — {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="doc-title" className="block text-xs font-medium text-[#646B73]">
            {t.docs.docTitle} *
          </label>
          <input
            id="doc-title"
            name="title"
            type="text"
            required
            placeholder={
              locale === 'th'
                ? 'เช่น สัญญาเช่าร้าน สาขาสุขุมวิท 71 (2568-2571)'
                : 'Sukhumvit 71 Shop Lease Agreement (2025-2028)'
            }
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="doc-expiry" className="block text-xs font-medium text-[#646B73]">
            {t.docs.expiresAt}
          </label>
          <input
            id="doc-expiry"
            name="expiresAt"
            type="date"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="doc-file" className="block text-xs font-medium text-[#646B73]">
            {t.docs.fileLabel} *
          </label>
          <input
            id="doc-file"
            type="file"
            accept="application/pdf,image/*"
            disabled={uploading}
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-xs"
          />
          {fileKey && (
            <p className="mt-1 text-[11px] font-medium text-[#2D5A52]">
              {locale === 'th' ? 'อัปโหลดไฟล์เรียบร้อย ✓' : 'File uploaded to private vault ✓'}
            </p>
          )}
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending || uploading || !fileKey}
            className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {uploading
              ? t.common.pleaseWait
              : isPending
                ? t.common.saving
                : t.docs.uploadButton}
          </button>
        </div>
      </form>
    </section>
  );
}
