'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { isAppError } from '@laundro/kernel';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { useI18n } from '@/lib/i18n/client';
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
    setBusyStep(isTh ? 'กำลังเปิดกล้องสแกน QR...' : 'Scanning QR...');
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
    setBusyStep(isTh ? 'กำลังอ่านพิกัด GPS...' : 'Reading GPS...');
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
    setBusyStep(isTh ? 'กำลังย่อขนาดและอัปโหลดรูป...' : 'Compressing & uploading photo...');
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

    setBusyStep(isTh ? 'กำลังลงเวลาเข้างาน...' : 'Checking in...');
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
    setBusyStep(isTh ? 'กำลังลงเวลาออกงาน...' : 'Checking out...');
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
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          {displayName ? `${t.maid.greeting}, ${displayName}` : t.common.staffAppName}
        </p>

        {activeShift ? (
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3B6E6C]" />
              <h1 className="text-xl font-semibold text-[#2D3136]">
                {t.maid.shiftStatusOn}
              </h1>
            </div>
            <p className="mt-1 text-sm text-[#646B73]">
              {t.common.branch}:{' '}
              <strong className="text-[#2D3136]">{activeShift.branchName}</strong>
            </p>
            <p className="mt-0.5 text-xs text-[#646B73]">
              {t.maid.checkedInAt}{' '}
              {new Date(activeShift.checkInAtIso).toLocaleTimeString(
                isTh ? 'th-TH' : 'en-US',
                { hour: '2-digit', minute: '2-digit' }
              )}{' '}
              • {activeShift.distanceMeters}m
            </p>
          </div>
        ) : (
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#B5B9BF]" />
              <h1 className="text-xl font-semibold text-[#2D3136]">
                {t.maid.shiftStatusOff}
              </h1>
            </div>
            <p className="mt-1 text-sm text-[#646B73]">
              {isTh
                ? 'สแกน QR ประจำสาขา ยืนยันพิกัด GPS และถ่ายรูปหน้าร้านเพื่อเริ่มกะงาน'
                : 'Scan the branch QR, verify GPS, and take a storefront photo to start your shift.'}
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-3 text-sm text-[#8F3B3B]">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-3 text-sm text-[#2D5A52]">
          {message}
        </div>
      )}

      {activeShift ? (
        <div className="space-y-3">
          <Link
            href="/maid/checklist"
            className="flex min-h-[60px] w-full items-center justify-center rounded-2xl bg-[#3B6E6C] px-5 text-base font-semibold text-white shadow-xs transition active:scale-[0.99] hover:bg-[#315C5A]"
          >
            {t.maid.shiftChecklistButton} ({activeShift.checklistCount})
          </Link>

          <button
            type="button"
            disabled={Boolean(busyStep)}
            onClick={handleQuickCheckOut}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl border border-[#DCDCD5] bg-white px-5 text-sm font-medium text-[#646B73] transition hover:bg-[#F2F2EE] disabled:opacity-60"
          >
            {busyStep ??
              (isTh
                ? 'ลงเวลาออกงานด่วน (ไม่ส่งรายงาน)'
                : 'Quick Check-Out (Without Report)')}
          </button>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          {/* Step 1: Scan Branch QR */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2D3136]">
                1. {t.branches.branchCheckInQr}
              </span>
              {qrToken && (
                <span className="rounded-full bg-[#E9F3F0] px-2.5 py-0.5 text-[11px] font-medium text-[#2D5A52]">
                  {isTh ? 'สแกนแล้ว' : 'Scanned'}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={Boolean(busyStep)}
              onClick={handleScanQr}
              className="min-h-[52px] w-full rounded-xl border border-[#3B6E6C] bg-[#F2F8F6] px-4 text-sm font-semibold text-[#2D5A52] transition active:scale-[0.99] disabled:opacity-60"
            >
              {qrToken
                ? isTh
                  ? 'สแกน QR สาขาใหม่'
                  : 'Re-scan Branch QR'
                : t.maid.scanBranchQr}
            </button>
            <input
              type="text"
              value={qrToken}
              onChange={(e) => setQrToken(extractToken(e.target.value))}
              placeholder={isTh ? 'หรือวางรหัส QR สาขา' : 'Or paste branch QR token'}
              className="w-full rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-2 font-mono text-xs text-[#646B73]"
            />
          </div>

          {/* Step 2: GPS Location */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2D3136]">
                2. {isTh ? 'ยืนยันพิกัด GPS' : 'GPS Verification'}
              </span>
              {coords && (
                <span className="rounded-full bg-[#E9F3F0] px-2.5 py-0.5 text-[11px] font-medium text-[#2D5A52]">
                  ±{coords.accuracy}m
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={Boolean(busyStep)}
              onClick={handleGetLocation}
              className="min-h-[52px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-sm font-medium text-[#2D3136] transition active:scale-[0.99] hover:bg-[#F2F2EE] disabled:opacity-60"
            >
              {coords
                ? `${isTh ? 'ได้พิกัดแล้ว' : 'GPS Captured'} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
                : isTh
                  ? 'ดึงพิกัด GPS ปัจจุบัน'
                  : 'Capture Current GPS Location'}
            </button>
          </div>

          {/* Step 3: Storefront Photo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2D3136]">
                3. {t.maid.takeSelfie}
              </span>
              {photoKey && (
                <span className="rounded-full bg-[#E9F3F0] px-2.5 py-0.5 text-[11px] font-medium text-[#2D5A52]">
                  {isTh ? 'อัปโหลดแล้ว' : 'Uploaded (WebP)'}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={Boolean(busyStep)}
              onClick={handleCapturePhoto}
              className="min-h-[52px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-sm font-medium text-[#2D3136] transition active:scale-[0.99] hover:bg-[#F2F2EE] disabled:opacity-60"
            >
              {photoKey
                ? isTh
                  ? 'ถ่ายรูปหน้าร้านใหม่'
                  : 'Retake Storefront Photo'
                : t.maid.takeSelfie}
            </button>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Storefront check-in preview"
                className="mt-2 h-36 w-full rounded-xl border border-[#E6E5E0] object-cover"
              />
            )}
          </div>

          {/* Optional Exception Reason */}
          <div>
            <label
              htmlFor="override-reason"
              className="block text-xs font-medium text-[#646B73]"
            >
              {isTh
                ? 'หมายเหตุกรณีพิกัด GPS คลาดเคลื่อน (ไม่บังคับ)'
                : 'Geofence Exception Note (Only if GPS is outside radius)'}
            </label>
            <input
              id="override-reason"
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder={
                isTh
                  ? 'เช่น สัญญาณ GPS ในอาคารคลาดเคลื่อน'
                  : 'e.g. Indoor GPS drift near back door'
              }
              className="mt-1 w-full rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-2 text-xs text-[#2D3136]"
            />
          </div>

          <button
            type="button"
            disabled={Boolean(busyStep)}
            onClick={handleCheckIn}
            className="min-h-[58px] w-full rounded-2xl bg-[#3B6E6C] px-5 text-base font-semibold text-white shadow-xs transition active:scale-[0.99] hover:bg-[#315C5A] disabled:opacity-60"
          >
            {busyStep ?? (isTh ? 'ยืนยันลงเวลาเข้างาน' : 'Confirm Check-In')}
          </button>
        </div>
      )}

      <Link
        href="/maid/report"
        className="flex min-h-[54px] w-full items-center justify-center rounded-2xl border border-[#E5D7C3] bg-[#FDF9F3] px-5 text-sm font-semibold text-[#7A5423] transition hover:bg-[#F8EFE1]"
      >
        {t.maid.reportIssueButton}
      </Link>
    </div>
  );
}
