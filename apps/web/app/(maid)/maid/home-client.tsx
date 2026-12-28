'use client';

import {
  Building2,
  CalendarClock,
  CalendarOff,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MoreVertical,
  QrCode,
  RefreshCw,
  Sparkles,
  Trash2,
  User,
  Wallet,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { isAppError } from '@laundro/kernel';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

  const [checkInOpen, setCheckInOpen] = useState(Boolean(initialQrToken) && !activeShift);
  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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
  const [formError, setFormError] = useState<string | null>(null);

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
    setFormError(null);
    setBusyStep(isTh ? 'กำลังเปิดกล้องสแกน QR…' : 'Scanning QR…');
    try {
      const scanned = await device.scanQrCode();
      setQrToken(extractToken(scanned));
      toast.success(isTh ? 'สแกน QR สาขาเรียบร้อยแล้ว' : 'Branch QR scanned.');
    } catch (err) {
      const msg = isAppError(err)
        ? err.message
        : isTh
          ? 'ไม่สามารถสแกน QR Code ได้'
          : 'Unable to scan QR code.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusyStep(null);
    }
  };

  const handleGetLocation = async () => {
    setFormError(null);
    setBusyStep(isTh ? 'กำลังอ่านพิกัด GPS…' : 'Reading GPS…');
    try {
      const loc = await device.getCurrentLocation();
      setCoords({
        lat: loc.latitude,
        lng: loc.longitude,
        accuracy: loc.accuracyMeters,
      });
      toast.success(isTh ? 'อ่านพิกัด GPS เรียบร้อยแล้ว' : 'GPS location captured.');
    } catch (err) {
      const msg = isAppError(err)
        ? err.message
        : isTh
          ? 'ไม่สามารถอ่านพิกัด GPS ได้'
          : 'Unable to read GPS location.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusyStep(null);
    }
  };

  const handleCapturePhoto = async () => {
    setFormError(null);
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
      toast.success(
        isTh
          ? `อัปโหลดรูปแล้ว (${formatFileSizeKb(captured.blob.size)})`
          : `Photo uploaded (${formatFileSizeKb(captured.blob.size)}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isTh
            ? 'ถ่ายรูปไม่สำเร็จ'
            : 'Photo capture failed.';
      setFormError(msg);
      toast.error(msg);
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
    setFormError(null);
    toast.info(isTh ? 'ลบรูปแล้ว' : 'Photo removed.');
  };

  const handleCheckIn = async () => {
    setFormError(null);
    if (branches.length > 0 && !selectedBranchId) {
      const msg = isTh ? 'กรุณาเลือกสาขาที่เข้างานก่อน' : 'Please select your branch first.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (!qrToken.trim()) {
      const msg = isTh
        ? 'กรุณาสแกนหรือวางรหัส QR เช็กอินประจำสาขาก่อน'
        : 'Please scan or paste the branch check-in QR code first.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (!coords) {
      const msg = isTh ? 'กรุณายืนยันพิกัด GPS ก่อน' : 'Please capture your GPS location first.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (isWithinGeofence === false && !overrideReason.trim() && selectedBranch) {
      const msg = isTh
        ? `พิกัดปัจจุบันห่างจากสาขา "${selectedBranch.name}" ${distanceToBranch} ม. (เกินระยะที่กำหนด ±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือกรอกหมายเหตุกรณี GPS คลาดเคลื่อน`
        : `You are ${distanceToBranch}m away from "${selectedBranch.name}" (allowed ±${selectedBranch.checkinRadiusMeters}m). Verify your branch or enter a GPS exception note.`;
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (!photoKey) {
      const msg = isTh
        ? 'กรุณาถ่ายรูป Selfie กับหน้างานก่อนลงเวลาเข้างาน'
        : 'Please take a check-in selfie/storefront photo first.';
      setFormError(msg);
      toast.error(msg);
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
        setFormError(res.error);
        toast.error(res.error);
      } else {
        toast.success(
          isTh
            ? `ลงเวลาเข้างานสาขา "${selectedBranch?.name ?? ''}" สำเร็จ`
            : (res.success ?? 'Checked in successfully.')
        );
        setCheckInOpen(false);
        setQrToken('');
        setOverrideReason('');
        if (photoPreview) {
          URL.revokeObjectURL(photoPreview);
        }
        setPhotoPreview(null);
        setPhotoKey(null);
        setPhotoSizeBytes(null);
        router.refresh();
      }
    } finally {
      setBusyStep(null);
    }
  };

  const handleQuickCheckOut = async () => {
    if (!activeShift) return;
    setBusyStep(isTh ? 'กำลังลงเวลาออกงาน…' : 'Checking out…');
    try {
      const res = await quickCheckOutAction({
        attendanceLogId: activeShift.attendanceLogId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(isTh ? 'ลงเวลาออกงานเรียบร้อยแล้ว' : 'Checked out successfully.');
        setCheckOutOpen(false);
        router.refresh();
      }
    } finally {
      setBusyStep(null);
    }
  };

  const handleComingSoon = (featureName: string) => {
    toast.info(
      isTh
        ? `${featureName} — กำลังพัฒนา เร็วๆ นี้`
        : `${featureName} — Coming soon.`
    );
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* 1. Top Status Card + ⋮ Menu */}
      <Card>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-supporting font-semibold text-primary-strong">
              {displayName ? `${t.maid.greeting}, ${displayName}` : t.common.staffAppName}
            </p>
            <h1 className="mt-1 text-title text-foreground">
              {activeShift ? t.maid.shiftStatusOn : t.maid.shiftStatusOff}
            </h1>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={isTh ? 'เปิดเมนูเพิ่มเติม' : 'Open more menu'}
              >
                <MoreVertical className="size-5 text-muted-foreground" strokeWidth={2} aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                {isTh ? 'เมนูพนักงาน' : 'Staff Menu'}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                <User className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
                <span>{isTh ? 'ข้อมูลส่วนตัว' : 'Profile'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => handleComingSoon(isTh ? 'แจ้งลา' : 'Leave Request')}
              >
                <CalendarOff className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
                <span>{isTh ? 'แจ้งลา' : 'Leave Request'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => handleComingSoon(isTh ? 'การเงิน' : 'Finance & Wages')}
              >
                <Wallet className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
                <span>{isTh ? 'การเงิน' : 'Finance'}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusBadge
            status={getShiftStatusMeta(activeShift ? 'on_shift' : 'pending', locale)}
          />
          {activeShift ? (
            <span className="text-caption text-muted-foreground tabular-nums">
              {activeShift.branchName} • {t.maid.checkedInAt}{' '}
              {formatTime(activeShift.checkInAtIso, locale)} ({activeShift.distanceMeters} ม.)
            </span>
          ) : (
            <span className="text-caption text-muted-foreground">
              {branches.length > 0
                ? isTh
                  ? `ดูแล ${branches.length} สาขา • แตะปุ่มด้านล่างเพื่อเช็คอิน`
                  : `Assigned to ${branches.length} branch(es)`
                : isTh
                  ? 'แตะปุ่มด้านล่างเพื่อเริ่มกะงาน'
                  : 'Tap below to start your shift'}
            </span>
          )}
        </div>
      </Card>

      {/* 2. Primary Full-Width Check-In / Check-Out Action Bar */}
      {activeShift ? (
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => setCheckOutOpen(true)}
          className="w-full"
        >
          <LogOut className="size-5" strokeWidth={2} aria-hidden />
          {isTh ? 'เช็คเอาท์ออกงาน' : 'Check Out'}
        </Button>
      ) : (
        <Button
          type="button"
          variant="default"
          size="lg"
          onClick={() => {
            setFormError(null);
            setCheckInOpen(true);
          }}
          className="w-full"
        >
          <LogIn className="size-5" strokeWidth={2} aria-hidden />
          {isTh ? 'เช็คอินเข้างาน' : 'Check In'}
        </Button>
      )}

      {/* 3. 2x2 Menu Cards Grid (Locked until checked in) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Card 1: Shift Report / Checklist */}
        {activeShift ? (
          <Link
            href="/maid/checklist"
            className="group flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-paper p-4 text-center transition-colors duration-150 hover:border-primary hover:bg-ice/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex size-12 items-center justify-center rounded-lg bg-ice text-primary-strong">
              <ClipboardCheck className="size-6" strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className="text-supporting font-semibold text-foreground">
                {isTh ? 'รายงานการทำงาน' : 'Shift Report'}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground tabular-nums">
                {isTh
                  ? `${activeShift.checklistCount} รายการตรวจ`
                  : `${activeShift.checklistCount} checklist items`}
              </p>
            </div>
          </Link>
        ) : (
          <div
            aria-disabled="true"
            className="relative flex min-h-[140px] cursor-not-allowed select-none flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-muted/60 p-4 text-center opacity-70"
          >
            <span className="absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral">
              <Lock className="size-3.5" strokeWidth={2} aria-hidden />
            </span>
            <span className="flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral">
              <ClipboardCheck className="size-6" strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className="text-supporting font-semibold text-muted-foreground">
                {isTh ? 'รายงานการทำงาน' : 'Shift Report'}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {isTh ? 'เช็คอินก่อนใช้งาน' : 'Check in to unlock'}
              </p>
            </div>
          </div>
        )}

        {/* Card 2: Report Shop / Machine Issue */}
        {activeShift ? (
          <Link
            href="/maid/report"
            className="group flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-paper p-4 text-center transition-colors duration-150 hover:border-primary hover:bg-warning-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex size-12 items-center justify-center rounded-lg bg-warning-soft text-warning">
              <Wrench className="size-6" strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className="text-supporting font-semibold text-foreground">
                {isTh ? 'แจ้งปัญหาร้าน/เครื่องจักร' : 'Report Issue'}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {isTh ? 'สแกน QR / แจ้งซ่อม' : 'Scan QR / Ticket'}
              </p>
            </div>
          </Link>
        ) : (
          <div
            aria-disabled="true"
            className="relative flex min-h-[140px] cursor-not-allowed select-none flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-muted/60 p-4 text-center opacity-70"
          >
            <span className="absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral">
              <Lock className="size-3.5" strokeWidth={2} aria-hidden />
            </span>
            <span className="flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral">
              <Wrench className="size-6" strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className="text-supporting font-semibold text-muted-foreground">
                {isTh ? 'แจ้งปัญหาร้าน/เครื่องจักร' : 'Report Issue'}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {isTh ? 'เช็คอินก่อนใช้งาน' : 'Check in to unlock'}
              </p>
            </div>
          </div>
        )}

        {/* Card 3: TBA Placeholder */}
        <button
          type="button"
          disabled={!activeShift}
          onClick={() => handleComingSoon(isTh ? 'ตารางกะงาน' : 'Shift Schedule')}
          className={`relative flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border p-4 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            activeShift
              ? 'bg-paper hover:bg-muted/60'
              : 'cursor-not-allowed bg-muted/60 opacity-70'
          }`}
        >
          {!activeShift && (
            <span className="absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral">
              <Lock className="size-3.5" strokeWidth={2} aria-hidden />
            </span>
          )}
          <span className="flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral">
            <CalendarClock className="size-6" strokeWidth={2} aria-hidden />
          </span>
          <div>
            <p className="text-supporting font-semibold text-muted-foreground">TBA</p>
            <p className="mt-0.5 text-caption text-muted-foreground">
              {isTh ? 'เร็วๆ นี้' : 'Coming soon'}
            </p>
          </div>
        </button>

        {/* Card 4: TBA Placeholder */}
        <button
          type="button"
          disabled={!activeShift}
          onClick={() => handleComingSoon(isTh ? 'ฟีเจอร์เพิ่มเติม' : 'More Features')}
          className={`relative flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border p-4 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            activeShift
              ? 'bg-paper hover:bg-muted/60'
              : 'cursor-not-allowed bg-muted/60 opacity-70'
          }`}
        >
          {!activeShift && (
            <span className="absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral">
              <Lock className="size-3.5" strokeWidth={2} aria-hidden />
            </span>
          )}
          <span className="flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral">
            <Sparkles className="size-6" strokeWidth={2} aria-hidden />
          </span>
          <div>
            <p className="text-supporting font-semibold text-muted-foreground">TBA</p>
            <p className="mt-0.5 text-caption text-muted-foreground">
              {isTh ? 'เร็วๆ นี้' : 'Coming soon'}
            </p>
          </div>
        </button>
      </div>

      {/* Dialog 1: Check-In Modal */}
      <Dialog open={checkInOpen} onOpenChange={setCheckInOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>{isTh ? 'เช็คอินเข้างาน' : 'Shift Check-In'}</DialogTitle>
            <DialogDescription>
              {isTh
                ? 'เลือกสาขา สแกน QR ยืนยันพิกัด GPS และถ่ายรูปหน้างานเพื่อเริ่มกะ'
                : 'Select branch, scan QR, verify GPS, and take a check-in photo.'}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-5">
            {/* Step 1: Branch Select (shadcn Select) + QR */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-supporting font-semibold text-foreground">
                  1. {isTh ? 'เลือกสาขา และ QR เช็กอิน' : 'Branch & Check-In QR'}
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
                    value={selectedBranchId}
                    onValueChange={(value) => {
                      setSelectedBranchId(value);
                      setFormError(null);
                    }}
                  >
                    <SelectTrigger id="maid-branch-select">
                      <SelectValue
                        placeholder={isTh ? 'เลือกสาขาที่เข้างาน' : 'Select branch'}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedBranch && (
                    <p className="text-caption text-muted-foreground tabular-nums">
                      {selectedBranch.address ? `${selectedBranch.address} • ` : ''}
                      {isTh
                        ? `รัศมีเช็กอิน ±${selectedBranch.checkinRadiusMeters} ม.`
                        : `Allowed radius ±${selectedBranch.checkinRadiusMeters} m`}
                    </p>
                  )}
                </div>
              )}

              <Button
                type="button"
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

            {/* Step 2: GPS Cross-Check */}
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
                type="button"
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
                      ? `ความแม่นยำ ±${coords.accuracy} ม. • ห่างจาก "${selectedBranch.name}" ${distanceToBranch} ม. (อนุญาต ±${selectedBranch.checkinRadiusMeters} ม.)`
                      : `Accuracy ±${coords.accuracy}m • Distance from "${selectedBranch.name}": ${distanceToBranch}m (allowed ±${selectedBranch.checkinRadiusMeters}m)`}
                  </p>
                  {isWithinGeofence === false && (
                    <Alert tone="warning">
                      {isTh
                        ? `พิกัดห่างจากสาขา "${selectedBranch.name}" เกินระยะ (±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือกรอกหมายเหตุด้านล่าง`
                        : `Location is outside "${selectedBranch.name}" (±${selectedBranch.checkinRadiusMeters}m). Check branch selection or enter a note below.`}
                    </Alert>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Selfie Photo */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-supporting font-semibold text-foreground">
                  3. {isTh ? 'ถ่ายรูป Selfie กับหน้างาน' : 'Check-In Selfie Photo'}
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
                  ? 'ย่อขนาดอัตโนมัติไม่เกิน 200 KB (WebP) สามารถถ่ายใหม่หรือลบรูปได้'
                  : 'Auto-compressed to max 200 KB (WebP). You can retake or remove.'}
              </p>

              {!photoPreview ? (
                <Button
                  type="button"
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
                      className="max-h-64 w-full rounded-md object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-paper px-3 py-2">
                    <span className="text-caption text-muted-foreground tabular-nums">
                      {photoSizeBytes
                        ? `${formatFileSizeKb(photoSizeBytes)} / 200 KB`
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
                    ? 'หมายเหตุกรณี GPS คลาดเคลื่อน (จำเป็นเมื่ออยู่นอกระยะ)'
                    : 'GPS Exception Note (Required when out of range)'
                  : isTh
                    ? 'หมายเหตุกรณี GPS คลาดเคลื่อน (ไม่บังคับ)'
                    : 'GPS Exception Note (Optional)'}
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

            {formError && <Alert tone="error">{formError}</Alert>}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(busyStep)}
              onClick={() => setCheckInOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              size="default"
              disabled={Boolean(busyStep)}
              aria-busy={Boolean(busyStep)}
              onClick={handleCheckIn}
            >
              {busyStep ? (
                <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden />
              )}
              {busyStep ?? (isTh ? 'ยืนยันลงเวลาเข้างาน' : 'Confirm Check-In')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Check-Out Modal */}
      <Dialog open={checkOutOpen} onOpenChange={setCheckOutOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>{isTh ? 'เช็คเอาท์ออกงาน' : 'Shift Check-Out'}</DialogTitle>
            <DialogDescription>
              {activeShift
                ? isTh
                  ? `สาขา ${activeShift.branchName} • เข้างานเมื่อ ${formatTime(activeShift.checkInAtIso, locale)}`
                  : `${activeShift.branchName} • Checked in at ${formatTime(activeShift.checkInAtIso, locale)}`
                : ''}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-3">
            <Link
              href="/maid/checklist"
              onClick={() => setCheckOutOpen(false)}
              className={buttonClasses({ variant: 'default', size: 'lg', className: 'w-full' })}
            >
              <ClipboardCheck className="size-5" strokeWidth={2} aria-hidden />
              {isTh
                ? `ทำรายงานการทำงานและเช็คเอาท์ (${activeShift?.checklistCount ?? 0})`
                : `Submit Shift Report & Check Out (${activeShift?.checklistCount ?? 0})`}
            </Link>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={Boolean(busyStep)}
              aria-busy={Boolean(busyStep)}
              onClick={handleQuickCheckOut}
              className="w-full"
            >
              {busyStep ? (
                <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <LogOut className="size-5" strokeWidth={2} aria-hidden />
              )}
              {busyStep ??
                (isTh
                  ? 'เช็คเอาท์ด่วน (ไม่ส่งรายงาน)'
                  : 'Quick Check-Out (Without Report)')}
            </Button>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={Boolean(busyStep)}
              onClick={() => setCheckOutOpen(false)}
            >
              {t.common.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 3: Staff Profile Modal (from ⋮ menu) */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>{isTh ? 'ข้อมูลส่วนตัว' : 'Staff Profile'}</DialogTitle>
            <DialogDescription>
              {isTh ? 'รายละเอียดบัญชีและสาขาที่คุณดูแล' : 'Your account and assigned branches.'}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4">
            <div className="rounded-md border border-border bg-background p-3.5">
              <p className="text-caption text-muted-foreground">{t.auth.fullName}</p>
              <p className="mt-0.5 text-body font-semibold text-foreground">
                {displayName || t.common.maid}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-supporting font-semibold text-foreground">
                {isTh
                  ? `สาขาที่ได้รับมอบหมาย (${branches.length})`
                  : `Assigned Branches (${branches.length})`}
              </p>
              {branches.length === 0 ? (
                <p className="text-supporting text-muted-foreground">
                  {isTh ? 'ยังไม่มีสาขาที่ได้รับมอบหมาย' : 'No branches assigned yet.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {branches.map((branch) => (
                    <li
                      key={branch.id}
                      className="rounded-md border border-border bg-paper p-3"
                    >
                      <p className="text-supporting font-semibold text-foreground">
                        {branch.name}
                      </p>
                      <p className="mt-0.5 text-caption text-muted-foreground tabular-nums">
                        {branch.address ? `${branch.address} • ` : ''}
                        {isTh
                          ? `รัศมีเช็กอิน ±${branch.checkinRadiusMeters} ม.`
                          : `Radius ±${branch.checkinRadiusMeters}m`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setProfileOpen(false)}>
              {isTh ? 'ปิด' : 'Close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
