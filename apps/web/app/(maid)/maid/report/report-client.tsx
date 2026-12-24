'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { isAppError } from '@laundro/kernel';
import type { AssetQrLookupResult, TicketSeverity } from '@laundro/mod-asset';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { useI18n } from '@/lib/i18n/client';
import { createTicketAction, lookupAssetByQrAction } from '../actions';

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const param = url.searchParams.get('token');
    if (param) return param;
  } catch {
    // Raw token
  }
  return trimmed;
}

async function uploadTicketPhotoBlob(blob: Blob, branchId: string): Promise<string> {
  const form = new FormData();
  form.append('file', blob, 'ticket.webp');
  form.append('branchId', branchId);
  form.append('module', 'asset');

  const res = await fetch('/api/maid/upload', { method: 'POST', body: form });
  const data = (await res.json()) as { fileKey?: string; error?: string };
  if (!res.ok || !data.fileKey) {
    throw new Error(data.error ?? 'Photo upload failed.');
  }
  return data.fileKey;
}

export function ReportIssueClient({
  defaultBranchId,
  initialAsset,
}: {
  defaultBranchId?: string;
  initialAsset: AssetQrLookupResult | null;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const device = useMemo(() => createWebDeviceAdapter(), []);

  const symptomPresets = isTh
    ? [
        'เครื่องไม่ทำงาน / เปิดไม่ติด',
        'น้ำรั่วซึม',
        'เหรียญ / ธนบัตรติด',
        'เครื่องอบไม่ร้อน',
        'ประตูเครื่องติดเปิดไม่ออก',
        'ปัญหาความสะอาด / ไฟฟ้า-ประปาร้าน',
      ]
    : [
        'Machine will not start',
        'Water leak',
        'Coin / bill jam',
        'Not heating / not drying',
        'Door stuck',
        'Store cleanliness / utility issue',
      ];

  const severityOptions: Array<{ value: TicketSeverity; label: string; style: string }> = [
    { value: 'low', label: t.tickets.severities.low, style: 'border-[#DCDCD5] text-[#2D3136]' },
    { value: 'medium', label: t.tickets.severities.medium, style: 'border-[#D9C7A3] text-[#7A5423]' },
    { value: 'high', label: t.tickets.severities.high, style: 'border-[#E2B5A8] text-[#8F3B3B]' },
    { value: 'critical', label: t.tickets.severities.critical, style: 'border-[#C98A8A] text-[#7A2626]' },
  ];

  const [mode, setMode] = useState<'asset' | 'general'>(initialAsset ? 'asset' : 'asset');
  const [selectedAsset, setSelectedAsset] = useState<AssetQrLookupResult | null>(initialAsset);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<TicketSeverity>('medium');
  const [photoKeys, setPhotoKeys] = useState<string[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const effectiveBranchId = selectedAsset?.branchId ?? defaultBranchId ?? '';

  const handleScanMachineQr = async () => {
    setError(null);
    setBusyLabel(isTh ? 'กำลังสแกน QR เครื่อง...' : 'Scanning Machine QR...');
    try {
      const scanned = await device.scanQrCode();
      const token = extractToken(scanned);
      const res = await lookupAssetByQrAction(token);
      if (res.error || !res.asset) {
        setError(
          res.error ?? (isTh ? 'ไม่พบรหัสเครื่องจาก QR นี้' : 'Machine QR not recognized.')
        );
        return;
      }
      setMode('asset');
      setSelectedAsset(res.asset);
    } catch (err) {
      setError(
        isAppError(err)
          ? err.message
          : isTh
            ? 'ไม่สามารถสแกน QR Code ได้'
            : 'Unable to scan QR code.'
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSnapPhoto = async () => {
    if (!effectiveBranchId) {
      setError(
        isTh
          ? 'กรุณาสแกน QR เครื่อง หรือเลือก "ปัญหาทั่วไปหน้าร้าน" ก่อน'
          : 'Please scan a machine QR or select General Shop Issue first.'
      );
      return;
    }
    setError(null);
    setBusyLabel(isTh ? 'กำลังย่อขนาดและอัปโหลดรูป...' : 'Compressing & uploading photo...');
    try {
      const captured = await device.captureCompressedPhoto({ maxWidth: 1280, quality: 0.75 });
      const fileKey = await uploadTicketPhotoBlob(captured.blob, effectiveBranchId);
      setPhotoKeys((prev) => [...prev, fileKey]);
      setPhotoPreviews((prev) => [...prev, captured.previewUrl]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'อัปโหลดรูปไม่สำเร็จ'
            : 'Photo upload failed.'
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim() || trimmedTitle;

    if (mode === 'asset' && !selectedAsset) {
      setError(
        isTh
          ? 'กรุณาสแกน QR เครื่อง หรือแตะ "ปัญหาทั่วไปหน้าร้าน"'
          : 'Scan a machine QR code or tap "General Shop Issue".'
      );
      return;
    }
    if (!trimmedTitle) {
      setError(
        isTh
          ? 'กรุณาเลือกอาการเสีย หรือพิมพ์หัวข้อปัญหา'
          : 'Please pick a symptom or enter a short issue title.'
      );
      return;
    }

    setBusyLabel(t.maid.submitting);
    try {
      const res = await createTicketAction({
        branchId: effectiveBranchId || null,
        assetId: mode === 'asset' ? selectedAsset?.assetId ?? null : null,
        title: trimmedTitle,
        description: trimmedDesc,
        severity,
        photoKeys,
      });

      if (res.error) {
        setError(res.error);
        return;
      }

      setSubmittedId(res.ticketId ?? 'submitted');
    } finally {
      setBusyLabel(null);
    }
  };

  if (submittedId) {
    return (
      <div className="rounded-2xl border border-[#C6DDD8] bg-white p-6 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F3F0] text-xl text-[#2D5A52]">
          ✓
        </div>
        <h1 className="mt-3 text-lg font-semibold text-[#2D3136]">
          {isTh ? 'ส่งใบแจ้งซ่อมเรียบร้อยแล้ว' : 'Issue Reported'}
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          {isTh
            ? 'ระบบได้แจ้งเตือนไปยังเจ้าของร้านผ่าน Telegram แล้ว'
            : 'The shop owner has been alerted via Telegram.'}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              setSubmittedId(null);
              setTitle('');
              setDescription('');
              setPhotoKeys([]);
              setPhotoPreviews([]);
            }}
            className="min-h-[50px] w-full rounded-xl bg-[#3B6E6C] px-4 text-sm font-semibold text-white"
          >
            {isTh ? 'แจ้งปัญหาเพิ่มเติม' : 'Report Another Issue'}
          </button>
          <Link
            href="/maid"
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#E6E5E0] bg-[#FAFAF8] text-sm font-medium text-[#2D3136]"
          >
            {isTh ? 'กลับหน้าหลักกะงาน' : 'Back to Shift Home'}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {t.nav.tickets}
          </p>
          <h1 className="mt-0.5 text-xl font-semibold text-[#2D3136]">
            {t.maid.reportTitle}
          </h1>
        </div>
        <Link
          href="/maid"
          className="rounded-lg border border-[#E6E5E0] bg-white px-3 py-1.5 text-xs font-medium text-[#646B73]"
        >
          {t.common.back}
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-3 text-sm text-[#8F3B3B]">
          {error}
        </div>
      )}

      {/* Tap 1: Target Machine or General Shop Issue */}
      <section className="space-y-3 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
        <p className="text-xs font-semibold text-[#2D3136]">{t.maid.step1Scan}</p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={handleScanMachineQr}
            className={`min-h-[52px] rounded-xl border px-3 text-xs font-semibold transition ${
              mode === 'asset'
                ? 'border-[#3B6E6C] bg-[#F2F8F6] text-[#2D5A52]'
                : 'border-[#DCDCD5] bg-[#FAFAF8] text-[#2D3136]'
            }`}
          >
            {isTh ? 'สแกน QR เครื่อง' : 'Scan Machine QR'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('general');
              setSelectedAsset(null);
            }}
            className={`min-h-[52px] rounded-xl border px-3 text-xs font-semibold transition ${
              mode === 'general'
                ? 'border-[#3B6E6C] bg-[#3B6E6C] text-white'
                : 'border-[#DCDCD5] bg-[#FAFAF8] text-[#2D3136]'
            }`}
          >
            {t.maid.generalShopIssue}
          </button>
        </div>

        {mode === 'asset' && selectedAsset && (
          <div className="rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] p-3 text-xs text-[#2D5A52]">
            <p className="font-semibold">
              {selectedAsset.code} — {selectedAsset.name}
            </p>
            <p className="mt-0.5 text-[#4A6F68]">
              {selectedAsset.branchName} • {selectedAsset.category}
            </p>
          </div>
        )}
      </section>

      {/* Tap 2: Symptom & Severity */}
      <section className="space-y-4 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
        <div>
          <p className="text-xs font-semibold text-[#2D3136]">{t.maid.step2Details}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {symptomPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTitle(preset)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  title === preset
                    ? 'border-[#3B6E6C] bg-[#3B6E6C] text-white'
                    : 'border-[#E6E5E0] bg-[#FAFAF8] text-[#2D3136]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="issue-title" className="block text-xs font-medium text-[#646B73]">
            {isTh ? 'หัวข้อปัญหา *' : 'Issue Title *'}
          </label>
          <input
            id="issue-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isTh ? 'เช่น เครื่องซัก W-01 เหรียญติด' : 'e.g. Washer W-01 coin jam'}
            className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-3 text-sm"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#646B73]">
            {isTh ? 'ระดับความเร่งด่วน' : 'Severity'}
          </span>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {severityOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSeverity(opt.value)}
                className={`min-h-[42px] rounded-xl border text-xs font-semibold transition ${
                  severity === opt.value
                    ? 'border-[#2D3136] bg-[#2D3136] text-white'
                    : `bg-[#FAFAF8] ${opt.style}`
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="issue-desc" className="block text-xs font-medium text-[#646B73]">
            {isTh ? 'รายละเอียดเพิ่มเติม (ไม่บังคับ)' : 'Short Details (Optional)'}
          </label>
          <textarea
            id="issue-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isTh ? 'อธิบายอาการเพิ่มเติม...' : 'What happened?'}
            className="mt-1 w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] p-3 text-sm"
          />
        </div>
      </section>

      {/* Tap 3: Photo & Submit */}
      <section className="space-y-3 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
        <p className="text-xs font-semibold text-[#2D3136]">{t.maid.step3Photo}</p>
        <button
          type="button"
          disabled={Boolean(busyLabel)}
          onClick={handleSnapPhoto}
          className="min-h-[52px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-sm font-medium text-[#2D3136] disabled:opacity-60"
        >
          {photoKeys.length > 0
            ? isTh
              ? `ถ่ายรูปเพิ่ม (แนบแล้ว ${photoKeys.length} รูป)`
              : `Snap Another Photo (${photoKeys.length} attached)`
            : isTh
              ? 'ถ่ายรูปจุดที่เสีย'
              : 'Snap Photo of Issue'}
        </button>

        {photoPreviews.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photoPreviews.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={`Issue photo ${i + 1}`}
                className="h-24 w-full rounded-xl border border-[#E6E5E0] object-cover"
              />
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        disabled={Boolean(busyLabel)}
        onClick={handleSubmit}
        className="min-h-[58px] w-full rounded-2xl bg-[#3B6E6C] px-5 text-base font-semibold text-white shadow-xs transition active:scale-[0.99] hover:bg-[#315C5A] disabled:opacity-60"
      >
        {busyLabel ?? t.maid.submitTicket}
      </button>
    </div>
  );
}
