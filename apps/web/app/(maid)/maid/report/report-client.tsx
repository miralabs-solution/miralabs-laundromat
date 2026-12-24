'use client';

import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  QrCode,
  Send,
  Store,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { isAppError } from '@laundro/kernel';
import type { AssetQrLookupResult, TicketSeverity } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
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

  const severityOptions: Array<{ value: TicketSeverity; label: string }> = [
    { value: 'low', label: t.tickets.severities.low },
    { value: 'medium', label: t.tickets.severities.medium },
    { value: 'high', label: t.tickets.severities.high },
    { value: 'critical', label: t.tickets.severities.critical },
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
    setBusyLabel(isTh ? 'กำลังสแกน QR เครื่อง…' : 'Scanning Machine QR…');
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
    setBusyLabel(isTh ? 'กำลังย่อขนาดและอัปโหลดรูป…' : 'Compressing & uploading photo…');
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
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-6" strokeWidth={2} aria-hidden />
        </div>
        <h1 className="mt-3 text-title text-foreground">
          {isTh ? 'ส่งใบแจ้งซ่อมเรียบร้อยแล้ว' : 'Issue Reported'}
        </h1>
        <p className="mt-1 text-supporting text-muted-foreground">
          {isTh
            ? 'ระบบได้แจ้งเตือนไปยังเจ้าของร้านผ่าน Telegram แล้ว'
            : 'The shop owner has been alerted via Telegram.'}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Button
            size="lg"
            onClick={() => {
              setSubmittedId(null);
              setTitle('');
              setDescription('');
              setPhotoKeys([]);
              setPhotoPreviews([]);
            }}
            className="w-full"
          >
            {isTh ? 'แจ้งปัญหาเพิ่มเติม' : 'Report Another Issue'}
          </Button>
          <Link
            href="/maid"
            className={buttonClasses({ variant: 'outline', size: 'lg', className: 'w-full' })}
          >
            {isTh ? 'กลับหน้าหลักกะงาน' : 'Back to Shift Home'}
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.tickets}</p>
          <h1 className="mt-0.5 text-title text-foreground">{t.maid.reportTitle}</h1>
        </div>
        <Link href="/maid" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
          <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
          {t.common.back}
        </Link>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Tap 1: Target Machine or General Shop Issue */}
      <Card className="space-y-3">
        <p className="text-supporting font-semibold text-foreground">{t.maid.step1Scan}</p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={handleScanMachineQr}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-md border px-3 text-supporting font-semibold transition-colors duration-150 ${
              mode === 'asset'
                ? 'border-2 border-primary bg-ice text-primary-strong'
                : 'border-border bg-paper text-foreground hover:bg-muted'
            }`}
          >
            <QrCode className="size-5" strokeWidth={2} aria-hidden />
            <span>{isTh ? 'สแกน QR เครื่อง' : 'Scan Machine QR'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('general');
              setSelectedAsset(null);
            }}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-md border px-3 text-supporting font-semibold transition-colors duration-150 ${
              mode === 'general'
                ? 'border-2 border-primary bg-ice text-primary-strong'
                : 'border-border bg-paper text-foreground hover:bg-muted'
            }`}
          >
            <Store className="size-5" strokeWidth={2} aria-hidden />
            <span>{t.maid.generalShopIssue}</span>
          </button>
        </div>

        {mode === 'asset' && selectedAsset && (
          <Alert tone="info" title={`${selectedAsset.code} — ${selectedAsset.name}`}>
            {selectedAsset.branchName} • {selectedAsset.category}
          </Alert>
        )}
      </Card>

      {/* Tap 2: Symptom & Severity */}
      <Card className="space-y-4">
        <div>
          <p className="text-supporting font-semibold text-foreground">{t.maid.step2Details}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {symptomPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTitle(preset)}
                className={`min-h-[44px] rounded-full border px-3.5 text-supporting font-semibold transition-colors duration-150 ${
                  title === preset
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-paper text-foreground hover:bg-muted'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="issue-title"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {isTh ? 'หัวข้อปัญหา *' : 'Issue Title *'}
          </label>
          <Input
            id="issue-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isTh ? 'เช่น เครื่องซัก W-01 เหรียญติด' : 'e.g. Washer W-01 coin jam'}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-supporting font-semibold text-foreground">
            {isTh ? 'ระดับความเร่งด่วน' : 'Severity'}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {severityOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSeverity(opt.value)}
                className={`min-h-[44px] rounded-md border text-supporting font-semibold transition-colors duration-150 ${
                  severity === opt.value
                    ? 'border-2 border-primary bg-ice text-primary-strong'
                    : 'border-border bg-paper text-foreground hover:bg-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="issue-desc"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {isTh ? 'รายละเอียดเพิ่มเติม (ไม่บังคับ)' : 'Short Details (Optional)'}
          </label>
          <Textarea
            id="issue-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isTh ? 'อธิบายอาการเพิ่มเติม…' : 'What happened?'}
          />
        </div>
      </Card>

      {/* Tap 3: Photo & Submit */}
      <Card className="space-y-3">
        <p className="text-supporting font-semibold text-foreground">{t.maid.step3Photo}</p>
        <Button
          variant="outline"
          size="lg"
          disabled={Boolean(busyLabel)}
          onClick={handleSnapPhoto}
          className="w-full"
        >
          <Camera className="size-5" strokeWidth={2} aria-hidden />
          {photoKeys.length > 0
            ? isTh
              ? `ถ่ายรูปเพิ่ม (แนบแล้ว ${photoKeys.length} รูป)`
              : `Snap Another Photo (${photoKeys.length} attached)`
            : isTh
              ? 'ถ่ายรูปจุดที่เสีย'
              : 'Snap Photo of Issue'}
        </Button>

        {photoPreviews.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photoPreviews.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={`Issue photo ${i + 1}`}
                className="h-24 w-full rounded-md border border-border object-cover"
              />
            ))}
          </div>
        )}
      </Card>

      <Button
        size="lg"
        disabled={Boolean(busyLabel)}
        aria-busy={Boolean(busyLabel)}
        onClick={handleSubmit}
        className="w-full"
      >
        {busyLabel ? (
          <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
        ) : (
          <Send className="size-5" strokeWidth={2} aria-hidden />
        )}
        {busyLabel ?? t.maid.submitTicket}
      </Button>
    </div>
  );
}
