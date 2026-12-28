'use client';

import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  Trash2,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { isAppError } from '@laundro/kernel';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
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

export interface MaidBranchOption {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  checkinRadiusMeters: number;
}

function computeDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusMeters = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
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

function formatFileSizeKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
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
  branches,
  initialQrToken,
  activeShift,
}: {
  displayName?: string;
  defaultBranchId?: string;
  branches: MaidBranchOption[];
  initialQrToken?: string;
  activeShift: ActiveShiftView | null;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const device = useMemo(() => createWebDeviceAdapter(), []);

  const initialBranchId = useMemo(() => {
    if (defaultBranchId && branches.some((b) => b.id === defaultBranchId)) {
      return defaultBranchId;
    }
    return branches[0]?.id ?? '';
  }, [branches, defaultBranchId]);

  const [selectedBranchId, setSelectedBranchId] = useState(initialBranchId);
  const [qrToken, setQrToken] = useState(initialQrToken ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(
    null
  );
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [photoSizeBytes, setPhotoSizeBytes] = useState<number | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId]
  );

  const distanceToBranch = useMemo(() => {
    if (!coords || !selectedBranch) return null;
    return computeDistanceMeters(
      selectedBranch.lat,
      selectedBranch.lng,
      coords.lat,
      coords.lng
    );
  }, [coords, selectedBranch]);

  const isWithinGeofence =
    distanceToBranch !== null && selectedBranch !== null
      ? distanceToBranch <= selectedBranch.checkinRadiusMeters
      : null;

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
      const targetBranchId = selectedBranchId || defaultBranchId || 'general';
      const uploadedKey = await uploadCompressedBlob(captured.blob, targetBranchId);

      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
      setPhotoPreview(captured.previewUrl);
      setPhotoKey(uploadedKey);
      setPhotoSizeBytes(captured.blob.size);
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

  const handleRemovePhoto = () => {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoPreview(null);
    setPhotoKey(null);
    setPhotoSizeBytes(null);
    setError(null);
  };

  const handleCheckIn = async () => {
    setError(null);
    setMessage(null);
    if (branches.length > 0 && !selectedBranchId) {
      setError(
        isTh ? 'กรุณาเลือกสาขาที่เข้างานก่อน' : 'Please select your branch first.'
      );
      return;
    }
    if (!qrToken.trim()) {
      setError(
        isTh
          ? 'กรุณาสแกนหรือวางรหัส QR เช็กอินประจำสาขาก่อน'
          : 'Please scan or paste the branch check-in QR code first.'
      );
      return;
    }
    if (!coords) {
      setError(
        isTh ? 'กรุณายืนยันพิกัด GPS ก่อน' : 'Please capture your GPS location first.'
      );
      return;
    }
    if (isWithinGeofence === false && !overrideReason.trim() && selectedBranch) {
      setError(
        isTh
          ? `พิกัดปัจจุบันห่างจากสาขา "${selectedBranch.name}" ${distanceToBranch} ม. (เกินระยะที่กำหนด ±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือกรอกหมายเหตุกรณี GPS คลาดเคลื่อนด้านบน`
          : `You are ${distanceToBranch}m away from "${selectedBranch.name}" (allowed ±${selectedBranch.checkinRadiusMeters}m). Verify your selected branch or enter a GPS exception note above.`
      );
      return;
    }
    if (!photoKey) {
      setError(
        isTh
          ? 'กรุณาถ่ายรูป Selfie กับหน้างานก่อนลงเวลาเข้างาน'
          : 'Please take a check-in selfie/storefront photo first.'
      );
      return;
    }

    setBusyStep(isTh ? 'กำลังลงเวลาเข้างาน…' : 'Checking in…');
    try {
      const res = await checkInAction({
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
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
              ? 'เลือกสาขาที่เข้างาน สแกน QR ประจำสาขา ยืนยันพิกัด GPS และถ่ายรูป Selfie กับหน้างานเพื่อเริ่มกะ'
              : 'Select your branch, scan its QR code, verify GPS distance, and take a selfie at the shop to start your shift.'}
          </p>
        )}
      </Card>

      {message && <Alert tone="success">{message}</Alert>}

      {activeShift ? (
        <div className="space-y-3">
          {error && <Alert tone="error">{error}</Alert>}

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
          {/* Step 1: Select Branch + Branch QR */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-supporting font-semibold text-foreground">
                1. {isTh ? 'เลือกสาขา และ QR เช็กอินประจำสาขา' : 'Branch & Check-In QR'}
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

            {branches.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="maid-branch-select"
                  className="flex items-center gap-1.5 text-caption font-semibold text-muted-foreground"
                >
                  <Building2 className="size-4" strokeWidth={2} aria-hidden />
                  {isTh
                    ? `สาขาที่คุณดูแล (${branches.length} สาขา)`
                    : `Assigned Branch (${branches.length})`}
                </label>
                <Select
                  id="maid-branch-select"
                  value={selectedBranchId}
                  onChange={(e) => {
                    setSelectedBranchId(e.target.value);
                    setError(null);
                  }}
                >
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </Select>
                {selectedBranch && (
                  <p className="text-caption text-muted-foreground tabular-nums">
                    {selectedBranch.address ? `${selectedBranch.address} • ` : ''}
                    {isTh
                      ? `รัศมีเช็กอินที่อนุญาต ±${selectedBranch.checkinRadiusMeters} ม.`
                      : `Allowed GPS radius ±${selectedBranch.checkinRadiusMeters} m`}
                  </p>
                )}
              </div>
            )}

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

          {/* Step 2: GPS Location + Live Cross-Check with Selected Branch */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-supporting font-semibold text-foreground">
                2. {isTh ? 'ยืนยันพิกัด GPS' : 'GPS Verification'}
              </span>
              {coords && isWithinGeofence !== null ? (
                <StatusBadge
                  status={
                    isWithinGeofence
                      ? {
                          label: isTh
                            ? `อยู่ในระยะ • ห่าง ${distanceToBranch} ม.`
                            : `In range • ${distanceToBranch}m`,
                          tone: 'success',
                          icon: 'check',
                        }
                      : {
                          label: isTh
                            ? `อยู่นอกระยะ • ห่าง ${distanceToBranch} ม.`
                            : `Out of range • ${distanceToBranch}m`,
                          tone: 'warning',
                          icon: 'alert',
                        }
                  }
                />
              ) : coords ? (
                <StatusBadge
                  status={{
                    label: `±${coords.accuracy}m`,
                    tone: 'info',
                    icon: 'circle',
                  }}
                />
              ) : null}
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
                ? `${isTh ? 'อัปเดตพิกัด GPS' : 'Refresh GPS'} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
                : isTh
                  ? 'ดึงพิกัด GPS ปัจจุบัน'
                  : 'Capture Current GPS Location'}
            </Button>

            {coords && selectedBranch && (
              <div className="space-y-2">
                <p className="text-caption text-muted-foreground tabular-nums">
                  {isTh
                    ? `ความแม่นยำอุปกรณ์ ±${coords.accuracy} ม. • ระยะห่างจาก "${selectedBranch.name}": ${distanceToBranch} ม. (อนุญาต ±${selectedBranch.checkinRadiusMeters} ม.)`
                    : `GPS accuracy ±${coords.accuracy}m • Distance from "${selectedBranch.name}": ${distanceToBranch}m (allowed ±${selectedBranch.checkinRadiusMeters}m)`}
                </p>
                {isWithinGeofence === false && (
                  <Alert tone="warning">
                    {isTh
                      ? `พิกัดปัจจุบันห่างจากสาขา "${selectedBranch.name}" เกินระยะที่กำหนด (±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือระบุหมายเหตุด้านล่างหากสัญญาณ GPS คลาดเคลื่อน`
                      : `Your current location is outside "${selectedBranch.name}" (±${selectedBranch.checkinRadiusMeters}m). Check that you selected the right branch or add an exception note below.`}
                  </Alert>
                )}
              </div>
            )}
          </div>

          {/* Step 3: Selfie / Storefront Photo with Size Limit + Remove/Retake */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-supporting font-semibold text-foreground">
                3. {isTh ? 'ถ่ายรูป Selfie กับหน้างาน' : 'Check-In Selfie / Storefront Photo'}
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

            <p className="text-caption text-muted-foreground">
              {isTh
                ? 'ระบบย่อขนาดอัตโนมัติไม่เกิน 200 KB (WebP) สามารถถ่ายใหม่หรือลบรูปได้'
                : 'Auto-compressed to max 200 KB (WebP). You can retake or remove the photo.'}
            </p>

            {!photoPreview ? (
              <Button
                variant="outline"
                size="lg"
                disabled={Boolean(busyStep)}
                onClick={handleCapturePhoto}
                className="w-full"
              >
                <Camera className="size-5" strokeWidth={2} aria-hidden />
                {isTh ? 'ถ่ายรูป Selfie กับหน้างาน' : 'Take Check-In Photo'}
              </Button>
            ) : (
              <div className="overflow-hidden rounded-lg border border-border bg-muted">
                <div className="flex items-center justify-center bg-muted p-2">
                  <img
                    src={photoPreview}
                    alt={isTh ? 'ตัวอย่างรูปเช็กอินหน้างาน' : 'Check-in photo preview'}
                    className="max-h-72 w-full rounded-md object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-paper px-3 py-2.5">
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {photoSizeBytes
                      ? isTh
                        ? `ขนาดไฟล์: ${formatFileSizeKb(photoSizeBytes)} / 200 KB`
                        : `Size: ${formatFileSizeKb(photoSizeBytes)} / 200 KB`
                      : 'WebP'}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={Boolean(busyStep)}
                      onClick={handleCapturePhoto}
                    >
                      <RefreshCw className="size-4" strokeWidth={2} aria-hidden />
                      {isTh ? 'ถ่ายใหม่' : 'Retake'}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={Boolean(busyStep)}
                      onClick={handleRemovePhoto}
                    >
                      <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                      {isTh ? 'ลบรูป' : 'Remove'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Optional Exception Reason */}
          <div>
            <label
              htmlFor="override-reason"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {isWithinGeofence === false
                ? isTh
                  ? 'หมายเหตุกรณีพิกัด GPS คลาดเคลื่อน (จำเป็นเมื่ออยู่นอกระยะ)'
                  : 'Geofence Exception Note (Required when out of range)'
                : isTh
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

          {error && <Alert tone="error">{error}</Alert>}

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
