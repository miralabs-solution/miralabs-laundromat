'use client';

import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  QrCode,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { isAppError } from '@laundro/kernel';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { formatTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { getShiftStatusMeta } from '@/lib/status';
import { checkInAction, quickCheckOutAction } from './actions';

export interface ActiveShiftView {
  attendanceLogId: string;
  branchId: string;
  branchName: string;
  checkInAtIso: string;
  distanceMeters: number;
  checklistCount: number;
}

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const param = url.searchParams.get('token');
    if (param) return param;
  } catch {
    // Not a URL; treat as raw token
  }
  return trimmed;
}

async function uploadCompressedBlob(blob: Blob, branchId: string): Promise<string> {
  const form = new FormData();
  form.append('file', blob, 'photo.webp');
  form.append('branchId', branchId);

  const res = await fetch('/api/maid/upload', {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as { fileKey?: string; error?: string };
  if (!res.ok || !data.fileKey) {
    throw new Error(data.error ?? 'Photo upload failed.');
  }
  return data.fileKey;
}

export function MaidHomeClient({
  displayName,
  defaultBranchId,
  initialQrToken,
  activeShift,
}: {
  displayName?: string;
  defaultBranchId?: string;
  initialQrToken?: string;
  activeShift: ActiveShiftView | null;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const device = useMemo(() => createWebDeviceAdapter(), []);

  const [qrToken, setQrToken] = useState(initialQrToken ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(
    null
  );
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleScanQr = async () => {
    setError(null);
    setBusyStep(isTh ? 'กำลังเปิดกล้องสแกน QR…' : 'Scanning QR…');
    try {
      const scanned = await device.scanQrCode();
      setQrToken(extractToken(scanned));
    } catch (err) {
      setError(
        isAppError(err)
          ? err.message
          : isTh
            ? 'ไม่สามารถสแกน QR Code ได้'
            : 'Unable to scan QR code.'
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleGetLocation = async () => {
    setError(null);
    setBusyStep(isTh ? 'กำลังอ่านพิกัด GPS…' : 'Reading GPS…');
    try {
      const loc = await device.getCurrentLocation();
      setCoords({
        lat: loc.latitude,
        lng: loc.longitude,
        accuracy: loc.accuracyMeters,
      });
    } catch (err) {
      setError(
        isAppError(err)
          ? err.message
          : isTh
            ? 'ไม่สามารถอ่านพิกัด GPS ได้'
            : 'Unable to read GPS location.'
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleCapturePhoto = async () => {
    setError(null);
    setBusyStep(isTh ? 'กำลังย่อขนาดและอัปโหลดรูป…' : 'Compressing & uploading photo…');
    try {
      const captured = await device.captureCompressedPhoto({ maxWidth: 1280, quality: 0.75 });
      setPhotoPreview(captured.previewUrl);
      const uploadedKey = await uploadCompressedBlob(
        captured.blob,
        defaultBranchId ?? 'general'
      );
      setPhotoKey(uploadedKey);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'ถ่ายรูปไม่สำเร็จ'
            : 'Photo capture failed.'
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleCheckIn = async () => {
    setError(null);
    setMessage(null);
    if (!qrToken.trim()) {
      setError(
        isTh
          ? 'กรุณาสแกน QR เช็กอินประจำสาขาก่อน'
          : 'Please scan the branch check-in QR code first.'
      );
      return;
    }
    if (!coords) {
      setError(
        isTh ? 'กรุณายืนยันพิกัด GPS ก่อน' : 'Please capture your GPS location first.'
      );
      return;
    }
    if (!photoKey) {
      setError(
        isTh
          ? 'กรุณาถ่ายรูปหน้าร้านก่อนลงเวลาเข้างาน'
          : 'Please take a storefront check-in photo first.'
      );
      return;
    }

    setBusyStep(isTh ? 'กำลังลงเวลาเข้างาน…' : 'Checking in…');
    try {
      const res = await checkInAction({
        checkinQrToken: qrToken.trim(),
        lat: coords.lat,
        lng: coords.lng,
        photoKey,
        ...(overrideReason.trim() ? { overrideReason: overrideReason.trim() } : {}),
      });
      if (res.error) {
        setError(res.error);
      } else {
        setMessage(res.success ?? (isTh ? 'ลงเวลาเข้างานสำเร็จ!' : 'Checked in!'));
        router.refresh();
      }
    } finally {
      setBusyStep(null);
    }
  };

  const handleQuickCheckOut = async () => {
    if (!activeShift) return;
    setError(null);
    setBusyStep(isTh ? 'กำลังลงเวลาออกงาน…' : 'Checking out…');
    try {
      const res = await quickCheckOutAction({
        attendanceLogId: activeShift.attendanceLogId,
      });
      if (res.error) {
        setError(res.error);
      } else {
        setMessage(res.success ?? (isTh ? 'ลงเวลาออกงานแล้ว' : 'Checked out.'));
        router.refresh();
      }
    } finally {
      setBusyStep(null);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-caption font-semibold text-primary-strong">
              {displayName ? `${t.maid.greeting}, ${displayName}` : t.common.staffAppName}
            </p>
            <h1 className="mt-1 text-title text-foreground">
              {activeShift ? t.maid.shiftStatusOn : t.maid.shiftStatusOff}
            </h1>
          </div>
          <StatusBadge
            status={getShiftStatusMeta(activeShift ? 'on_shift' : 'pending', locale)}
          />
        </div>

        {activeShift ? (
          <div className="mt-2 space-y-0.5 text-supporting text-muted-foreground">
            <p>
              {t.common.branch}:{' '}
              <strong className="font-semibold text-foreground">
                {activeShift.branchName}
              </strong>
            </p>
            <p className="text-caption tabular-nums">
              {t.maid.checkedInAt} {formatTime(activeShift.checkInAtIso, locale)} •{' '}
              {activeShift.distanceMeters} m
            </p>
          </div>
        ) : (
          <p className="mt-2 text-supporting text-muted-foreground">
            {isTh
              ? 'สแกน QR ประจำสาขา ยืนยันพิกัด GPS และถ่ายรูปหน้าร้านเพื่อเริ่มกะงาน'
              : 'Scan the branch QR, verify GPS, and take a storefront photo to start your shift.'}
          </p>
        )}
      </Card>

      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}

      {activeShift ? (
        <div className="space-y-3">
          <Link
            href="/maid/checklist"
            className={buttonClasses({ variant: 'default', size: 'lg', className: 'w-full' })}
          >
            <ClipboardCheck className="size-5" strokeWidth={2} aria-hidden />
            {t.maid.shiftChecklistButton} ({activeShift.checklistCount})
          </Link>

          <Button
            variant="outline"
            size="lg"
            disabled={Boolean(busyStep)}
            aria-busy={Boolean(busyStep)}
            onClick={handleQuickCheckOut}
            className="w-full"
          >
            {busyStep && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
            {busyStep ??
              (isTh
                ? 'ลงเวลาออกงานด่วน (ไม่ส่งรายงาน)'
                : 'Quick Check-Out (Without Report)')}
          </Button>
        </div>
      ) : (
        <Card className="space-y-5">
          {/* Step 1: Scan Branch QR */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-supporting font-semibold text-foreground">
                1. {t.branches.branchCheckInQr}
              </span>
              {qrToken && (
                <StatusBadge
                  status={{
                    label: isTh ? 'สแกนแล้ว' : 'Scanned',
                    tone: 'success',
                    icon: 'check',
                  }}
                />
              )}
            </div>
            <Button
              variant="secondary"
              size="lg"
              disabled={Boolean(busyStep)}
              onClick={handleScanQr}
              className="w-full"
            >
              <QrCode className="size-5" strokeWidth={2} aria-hidden />
              {qrToken
                ? isTh
                  ? 'สแกน QR สาขาใหม่'
                  : 'Re-scan Branch QR'
                : t.maid.scanBranchQr}
            </Button>
            <Input
              type="text"
              value={qrToken}
              onChange={(e) => setQrToken(extractToken(e.target.value))}
              placeholder={isTh ? 'หรือวางรหัส QR สาขา' : 'Or paste branch QR token'}
              className="font-mono text-supporting"
            />
          </div>

          {/* Step 2: GPS Location */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-supporting font-semibold text-foreground">
                2. {isTh ? 'ยืนยันพิกัด GPS' : 'GPS Verification'}
              </span>
              {coords && (
                <StatusBadge
                  status={{
                    label: `±${coords.accuracy}m`,
                    tone: 'success',
                    icon: 'check',
                  }}
                />
              )}
            </div>
            <Button
              variant="outline"
              size="lg"
              disabled={Boolean(busyStep)}
              onClick={handleGetLocation}
              className="w-full"
            >
              <MapPin className="size-5" strokeWidth={2} aria-hidden />
              {coords
                ? `${isTh ? 'ได้พิกัดแล้ว' : 'GPS Captured'} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
                : isTh
                  ? 'ดึงพิกัด GPS ปัจจุบัน'
                  : 'Capture Current GPS Location'}
            </Button>
          </div>

          {/* Step 3: Storefront Photo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-supporting font-semibold text-foreground">
                3. {t.maid.takeSelfie}
              </span>
              {photoKey && (
                <StatusBadge
                  status={{
                    label: isTh ? 'อัปโหลดแล้ว' : 'Uploaded',
                    tone: 'success',
                    icon: 'check',
                  }}
                />
              )}
            </div>
            <Button
              variant="outline"
              size="lg"
              disabled={Boolean(busyStep)}
              onClick={handleCapturePhoto}
              className="w-full"
            >
              <Camera className="size-5" strokeWidth={2} aria-hidden />
              {photoKey
                ? isTh
                  ? 'ถ่ายรูปหน้าร้านใหม่'
                  : 'Retake Storefront Photo'
                : t.maid.takeSelfie}
            </Button>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Storefront check-in preview"
                className="mt-2 h-40 w-full rounded-md border border-border object-cover"
              />
            )}
          </div>

          {/* Optional Exception Reason */}
          <div>
            <label
              htmlFor="override-reason"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {isTh
                ? 'หมายเหตุกรณีพิกัด GPS คลาดเคลื่อน (ไม่บังคับ)'
                : 'Geofence Exception Note (Optional)'}
            </label>
            <Input
              id="override-reason"
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder={
                isTh
                  ? 'เช่น สัญญาณ GPS ในอาคารคลาดเคลื่อน'
                  : 'e.g. Indoor GPS drift near back door'
              }
            />
          </div>

          <Button
            size="lg"
            disabled={Boolean(busyStep)}
            aria-busy={Boolean(busyStep)}
            onClick={handleCheckIn}
            className="w-full"
          >
            {busyStep ? (
              <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden />
            )}
            {busyStep ?? (isTh ? 'ยืนยันลงเวลาเข้างาน' : 'Confirm Check-In')}
          </Button>
        </Card>
      )}

      <Link
        href="/maid/report"
        className={buttonClasses({
          variant: 'outline',
          size: 'lg',
          className: 'w-full border-border bg-warning-soft text-warning hover:bg-warning-soft/80',
        })}
      >
        <Wrench className="size-5" strokeWidth={2} aria-hidden />
        {t.maid.reportIssueButton}
      </Link>
    </div>
  );
}
