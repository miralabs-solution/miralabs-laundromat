'use client';

import {
  Building2,
  CalendarOff,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MoreVertical,
  QrCode,
  RefreshCw,
  Trash2,
  User,
  Wallet,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { localizeMaidError } from '@/lib/maid-errors';
import { uploadMaidPhoto } from '@/lib/maid-upload';
import { getShiftStatusMeta } from '@/lib/status';
import {
  checkInAction,
  lookupBranchByQrAction,
  quickCheckOutAction,
} from './actions';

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
  lng2: number,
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

function formatWorkedDuration(
  checkInAtIso: string,
  nowMs: number,
  isTh: boolean,
): {
  human: string;
  hoursDecimal: string;
} {
  const diffMs = Math.max(0, nowMs - new Date(checkInAtIso).getTime());
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hoursDecimal = (diffMs / 3_600_000).toFixed(2);
  const human = isTh
    ? `${hours} ชม. ${minutes} นาที`
    : `${hours} hr ${minutes} min`;
  return { human, hoursDecimal };
}

export function MaidHomeClient({
  displayName,
  defaultBranchId,
  branches,
  initialQrToken,
  initialQrBranchId,
  initialQrError,
  notice,
  postCheckInNext,
  activeShift,
}: {
  displayName?: string;
  defaultBranchId?: string;
  branches: MaidBranchOption[];
  initialQrToken?: string;
  initialQrBranchId?: string;
  initialQrError?: string;
  notice?: 'checkin_required';
  postCheckInNext?: string;
  activeShift: ActiveShiftView | null;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const device = useMemo(() => createWebDeviceAdapter(), []);

  const initialBranchId = useMemo(() => {
    if (
      initialQrBranchId &&
      branches.some((b) => b.id === initialQrBranchId)
    ) {
      return initialQrBranchId;
    }
    if (defaultBranchId && branches.some((b) => b.id === defaultBranchId)) {
      return defaultBranchId;
    }
    return branches[0]?.id ?? '';
  }, [branches, defaultBranchId, initialQrBranchId]);

  const [checkInOpen, setCheckInOpen] = useState(
    (Boolean(initialQrToken) || Boolean(initialQrError)) && !activeShift,
  );
  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [selectedBranchId, setSelectedBranchId] = useState(initialBranchId);
  const [resolvedQrBranch, setResolvedQrBranch] =
    useState<MaidBranchOption | null>(null);
  const [qrToken, setQrToken] = useState(initialQrToken ?? '');
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [photoSizeBytes, setPhotoSizeBytes] = useState<number | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(() =>
    initialQrError ? localizeMaidError(initialQrError, locale) : null,
  );
  const [checkOutError, setCheckOutError] = useState<string | null>(null);

  const formErrorRef = useRef<HTMLDivElement | null>(null);
  const checkOutErrorRef = useRef<HTMLDivElement | null>(null);
  const noticeShownRef = useRef(false);

  useEffect(() => {
    if (notice === 'checkin_required' && !activeShift && !noticeShownRef.current) {
      noticeShownRef.current = true;
      toast.info(
        isTh
          ? 'กรุณาเช็กอินเข้างานก่อนใช้งานเมนูนี้'
          : 'Please check in first before accessing this page.',
      );
    }
  }, [notice, activeShift, isTh]);

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const showFormError = (message: string) => {
    setFormError(message);
    toast.error(message);
    requestAnimationFrame(() => {
      formErrorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const showCheckOutError = (message: string) => {
    setCheckOutError(message);
    toast.error(message);
    requestAnimationFrame(() => {
      checkOutErrorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const selectedBranch = useMemo(() => {
    const matched = branches.find((b) => b.id === selectedBranchId);
    if (matched) return matched;
    if (resolvedQrBranch && resolvedQrBranch.id === selectedBranchId) {
      return resolvedQrBranch;
    }
    return null;
  }, [branches, selectedBranchId, resolvedQrBranch]);

  const distanceToBranch = useMemo(() => {
    if (!coords || !selectedBranch) return null;
    return computeDistanceMeters(
      selectedBranch.lat,
      selectedBranch.lng,
      coords.lat,
      coords.lng,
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
      const scanned = await device.scanQrCode({
        title: t.maid.scanBranchQr,
        cancelLabel: t.common.cancel,
        locale,
      });
      if (!scanned) {
        return;
      }

      const token = extractToken(scanned);
      setBusyStep(isTh ? 'กำลังตรวจสอบ QR สาขา…' : 'Verifying branch QR…');
      const lookup = await lookupBranchByQrAction(token);
      if (lookup.error || !lookup.branch) {
        showFormError(
          localizeMaidError(
            lookup.error,
            locale,
            isTh ? 'ไม่พบสาขาจาก QR Code นี้' : 'Branch QR code not recognized.',
          ),
        );
        return;
      }

      setQrToken(token);
      setSelectedBranchId(lookup.branch.id);
      setResolvedQrBranch({
        id: lookup.branch.id,
        name: lookup.branch.name,
        address: null,
        lat: lookup.branch.lat,
        lng: lookup.branch.lng,
        checkinRadiusMeters: lookup.branch.checkinRadiusMeters,
      });
      toast.success(
        isTh
          ? `สแกน QR สาขา "${lookup.branch.name}" เรียบร้อยแล้ว`
          : `Branch QR scanned: ${lookup.branch.name}`,
      );
    } catch (err) {
      showFormError(
        localizeMaidError(
          err,
          locale,
          isTh ? 'ไม่สามารถสแกน QR Code ได้' : 'Unable to scan QR code.',
        ),
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleGetLocation = async () => {
    setFormError(null);
    setBusyStep(isTh ? 'กำลังอ่านพิกัด GPS…' : 'Reading GPS…');
    try {
      const loc = await device.getCurrentLocation({ locale });
      setCoords({
        lat: loc.latitude,
        lng: loc.longitude,
        accuracy: loc.accuracyMeters,
      });
      toast.success(
        isTh ? 'อ่านพิกัด GPS เรียบร้อยแล้ว' : 'GPS location captured.',
      );
    } catch (err) {
      showFormError(
        localizeMaidError(
          err,
          locale,
          isTh ? 'ไม่สามารถอ่านพิกัด GPS ได้' : 'Unable to read GPS location.',
        ),
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleCapturePhoto = async () => {
    setFormError(null);
    setBusyStep(
      isTh ? 'กำลังย่อขนาดและอัปโหลดรูป…' : 'Compressing & uploading photo…',
    );
    let capturedPreviewUrl: string | null = null;
    try {
      const captured = await device.captureCompressedPhoto({
        maxWidth: 1280,
        quality: 0.75,
        locale,
      });
      if (!captured) {
        return;
      }
      capturedPreviewUrl = captured.previewUrl;

      const targetBranchId = selectedBranchId || defaultBranchId || 'general';
      const uploadedKey = await uploadMaidPhoto({
        blob: captured.blob,
        branchId: targetBranchId,
        locale,
      });

      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
      setPhotoPreview(captured.previewUrl);
      setPhotoKey(uploadedKey);
      setPhotoSizeBytes(captured.blob.size);
      capturedPreviewUrl = null;
      toast.success(
        isTh
          ? `อัปโหลดรูปแล้ว (${formatFileSizeKb(captured.blob.size)})`
          : `Photo uploaded (${formatFileSizeKb(captured.blob.size)}).`,
      );
    } catch (err) {
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
      }
      showFormError(
        localizeMaidError(
          err,
          locale,
          isTh ? 'ถ่ายรูปหรืออัปโหลดไม่สำเร็จ' : 'Photo capture failed.',
        ),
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
    setFormError(null);
    toast.info(isTh ? 'ลบรูปแล้ว' : 'Photo removed.');
  };

  const handleCheckIn = async () => {
    setFormError(null);
    if (!selectedBranchId && !qrToken.trim()) {
      showFormError(
        isTh
          ? 'กรุณาเลือกสาขาที่เข้างาน หรือสแกน QR ประจำสาขาก่อน'
          : 'Please select your branch or scan the branch QR code first.',
      );
      return;
    }
    if (!coords) {
      showFormError(
        isTh
          ? 'กรุณายืนยันพิกัด GPS ก่อน'
          : 'Please capture your GPS location first.',
      );
      return;
    }
    if (
      isWithinGeofence === false &&
      !overrideReason.trim() &&
      selectedBranch
    ) {
      showFormError(
        isTh
          ? `พิกัดปัจจุบันห่างจากสาขา "${selectedBranch.name}" ${distanceToBranch} ม. (เกินระยะที่กำหนด ±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือกรอกหมายเหตุกรณี GPS คลาดเคลื่อน`
          : `You are ${distanceToBranch} m away from "${selectedBranch.name}" (allowed ±${selectedBranch.checkinRadiusMeters} m). Verify your branch or enter a GPS exception note.`,
      );
      return;
    }
    if (!photoKey) {
      showFormError(
        isTh
          ? 'กรุณาถ่ายรูป Selfie กับหน้างานก่อนลงเวลาเข้างาน'
          : 'Please take a check-in selfie/storefront photo first.',
      );
      return;
    }

    setBusyStep(isTh ? 'กำลังลงเวลาเข้างาน…' : 'Checking in…');
    try {
      const res = await checkInAction({
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
        ...(qrToken.trim() ? { checkinQrToken: qrToken.trim() } : {}),
        lat: coords.lat,
        lng: coords.lng,
        photoKey,
        ...(overrideReason.trim()
          ? { overrideReason: overrideReason.trim() }
          : {}),
      });
      if (res.error) {
        showFormError(localizeMaidError(res.error, locale));
      } else {
        toast.success(
          isTh
            ? `ลงเวลาเข้างานสาขา "${selectedBranch?.name ?? ''}" สำเร็จ`
            : (res.success ?? 'Checked in successfully.'),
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
        if (postCheckInNext) {
          router.push(postCheckInNext);
          router.refresh();
        } else {
          router.refresh();
        }
      }
    } catch (err) {
      showFormError(
        localizeMaidError(
          err,
          locale,
          isTh
            ? 'ไม่สามารถลงเวลาเข้างานได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
            : 'Unable to check in. Please check your connection and try again.',
        ),
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleQuickCheckOut = async () => {
    if (!activeShift) return;
    setCheckOutError(null);
    setBusyStep(isTh ? 'กำลังลงเวลาออกงาน…' : 'Checking out…');
    try {
      const res = await quickCheckOutAction({
        attendanceLogId: activeShift.attendanceLogId,
      });
      if (res.error) {
        showCheckOutError(localizeMaidError(res.error, locale));
      } else {
        toast.success(
          isTh ? 'ลงเวลาออกงานเรียบร้อยแล้ว' : 'Checked out successfully.',
        );
        setCheckOutOpen(false);
        router.refresh();
      }
    } catch (err) {
      showCheckOutError(
        localizeMaidError(
          err,
          locale,
          isTh
            ? 'ไม่สามารถลงเวลาออกงานได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
            : 'Unable to check out. Please check your connection and try again.',
        ),
      );
    } finally {
      setBusyStep(null);
    }
  };

  const handleComingSoon = (featureName: string) => {
    toast.info(
      isTh
        ? `${featureName} — กำลังพัฒนา เร็วๆ นี้`
        : `${featureName} — Coming soon.`,
    );
  };

  return (
    <div className='mx-auto max-w-lg space-y-4'>
      {notice === 'checkin_required' && !activeShift && (
        <Alert
          tone='warning'
          title={isTh ? 'กรุณาเช็กอินเข้างานก่อน' : 'Check-in required first'}
        >
          {postCheckInNext
            ? isTh
              ? 'เช็กอินเข้างานให้เรียบร้อย แล้วระบบจะพาคุณไปยังหน้าที่เปิดค้างไว้โดยอัตโนมัติ'
              : 'Complete your shift check-in first and we will take you straight to the page you opened.'
            : isTh
              ? 'กรุณาเช็กอินเข้างานก่อนเริ่มส่งรายงานหรือแจ้งปัญหา'
              : 'Please check in to your shift before submitting reports or issues.'}
        </Alert>
      )}

      {/* 1. Top Status Card + ⋮ Menu */}
      <Card>
        <div className='flex items-start justify-between gap-2'>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-supporting font-semibold text-primary-strong'>
              {displayName
                ? `${t.maid.greeting}, ${displayName}`
                : t.common.staffAppName}
            </p>
            <h1 className='mt-1 text-title text-foreground'>
              {activeShift ? t.maid.shiftStatusOn : t.maid.shiftStatusOff}
            </h1>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                aria-label={isTh ? 'เปิดเมนูเพิ่มเติม' : 'Open more menu'}
              >
                <MoreVertical
                  className='size-5 text-muted-foreground'
                  strokeWidth={2}
                  aria-hidden
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuLabel>
                {isTh ? 'เมนูพนักงาน' : 'Staff Menu'}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                <User
                  className='size-4 text-muted-foreground'
                  strokeWidth={2}
                  aria-hidden
                />
                <span>{isTh ? 'ข้อมูลส่วนตัว' : 'Profile'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  handleComingSoon(isTh ? 'ประวัติการทำงาน' : 'Work History')
                }
              >
                <History
                  className='size-4 text-muted-foreground'
                  strokeWidth={2}
                  aria-hidden
                />
                <span>{isTh ? 'ประวัติการทำงาน' : 'Work History'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  handleComingSoon(isTh ? 'แจ้งลา' : 'Leave Request')
                }
              >
                <CalendarOff
                  className='size-4 text-muted-foreground'
                  strokeWidth={2}
                  aria-hidden
                />
                <span>{isTh ? 'แจ้งลา' : 'Leave Request'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  handleComingSoon(isTh ? 'การเงิน' : 'Finance & Wages')
                }
              >
                <Wallet
                  className='size-4 text-muted-foreground'
                  strokeWidth={2}
                  aria-hidden
                />
                <span>{isTh ? 'การเงิน' : 'Finance'}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className='mt-3 flex flex-wrap items-center gap-2'>
          <StatusBadge
            status={getShiftStatusMeta(
              activeShift ? 'on_shift' : 'pending',
              locale,
            )}
          />
          {activeShift ? (
            <span className='text-caption text-muted-foreground tabular-nums'>
              {activeShift.branchName} • {t.maid.checkedInAt}{' '}
              {formatTime(activeShift.checkInAtIso, locale)} (
              {activeShift.distanceMeters} {isTh ? 'ม.' : 'm'})
            </span>
          ) : (
            <span className='text-caption text-muted-foreground'>
              {branches.length > 0
                ? isTh
                  ? `ดูแล ${branches.length} สาขา • แตะปุ่มด้านล่างเพื่อเช็กอิน`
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
          type='button'
          variant='secondary'
          size='lg'
          onClick={() => {
            setCheckOutError(null);
            setCheckOutOpen(true);
          }}
          className='w-full'
        >
          <LogOut className='size-5' strokeWidth={2} aria-hidden />
          {isTh ? 'เช็กเอาต์ออกงาน' : 'Check Out'}
        </Button>
      ) : (
        <Button
          type='button'
          variant='default'
          size='lg'
          onClick={() => {
            setFormError(null);
            setCheckInOpen(true);
          }}
          className='w-full'
        >
          <LogIn className='size-5' strokeWidth={2} aria-hidden />
          {isTh ? 'เช็กอินเข้างาน' : 'Check In'}
        </Button>
      )}

      {/* 3. 2x2 Menu Cards Grid (Locked until checked in) */}
      <div className='grid grid-cols-2 gap-3 sm:gap-4'>
        {/* Card 1: Shift Report / Checklist */}
        {activeShift ? (
          <Link
            href='/maid/checklist'
            className='group flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-paper p-4 text-center transition-colors duration-150 hover:border-primary hover:bg-ice/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
          >
            <span className='flex size-12 items-center justify-center rounded-lg bg-ice text-primary-strong'>
              <ClipboardCheck className='size-6' strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className='text-supporting font-semibold text-foreground'>
                {isTh ? 'รายงานการทำงาน' : 'Shift Report'}
              </p>
              <p className='mt-0.5 text-caption text-muted-foreground tabular-nums'>
                {isTh
                  ? `${activeShift.checklistCount} รายการตรวจ`
                  : `${activeShift.checklistCount} checklist items`}
              </p>
            </div>
          </Link>
        ) : (
          <div
            aria-disabled='true'
            className='relative flex min-h-[140px] cursor-not-allowed select-none flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-muted/60 p-4 text-center opacity-70'
          >
            <span className='absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral'>
              <Lock className='size-3.5' strokeWidth={2} aria-hidden />
            </span>
            <span className='flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral'>
              <ClipboardCheck className='size-6' strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className='text-supporting font-semibold text-muted-foreground'>
                {isTh ? 'รายงานการทำงาน' : 'Shift Report'}
              </p>
              <p className='mt-0.5 text-caption text-muted-foreground'>
                {isTh ? 'เช็กอินก่อนใช้งาน' : 'Check in to unlock'}
              </p>
            </div>
          </div>
        )}

        {/* Card 2: Report Shop / Machine Issue */}
        {activeShift ? (
          <Link
            href='/maid/report'
            className='group flex min-h-[140px] flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-paper p-4 text-center transition-colors duration-150 hover:border-primary hover:bg-warning-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
          >
            <span className='flex size-12 items-center justify-center rounded-lg bg-warning-soft text-warning'>
              <Wrench className='size-6' strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className='text-supporting font-semibold text-foreground'>
                {isTh ? 'แจ้งปัญหาร้าน/เครื่องจักร' : 'Report Issue'}
              </p>
              <p className='mt-0.5 text-caption text-muted-foreground'>
                {isTh ? 'สแกน QR / แจ้งซ่อม' : 'Scan QR / Ticket'}
              </p>
            </div>
          </Link>
        ) : (
          <div
            aria-disabled='true'
            className='relative flex min-h-[140px] cursor-not-allowed select-none flex-col items-center justify-center gap-2.5 rounded-lg border border-border bg-muted/60 p-4 text-center opacity-70'
          >
            <span className='absolute top-2.5 right-2.5 inline-flex size-7 items-center justify-center rounded-full bg-neutral-soft text-neutral'>
              <Lock className='size-3.5' strokeWidth={2} aria-hidden />
            </span>
            <span className='flex size-12 items-center justify-center rounded-lg bg-neutral-soft text-neutral'>
              <Wrench className='size-6' strokeWidth={2} aria-hidden />
            </span>
            <div>
              <p className='text-supporting font-semibold text-muted-foreground'>
                {isTh ? 'แจ้งปัญหาร้าน/เครื่องจักร' : 'Report Issue'}
              </p>
              <p className='mt-0.5 text-caption text-muted-foreground'>
                {isTh ? 'เช็กอินก่อนใช้งาน' : 'Check in to unlock'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Dialog 1: Check-In Modal */}
      <Dialog open={checkInOpen} onOpenChange={setCheckInOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>
              {isTh ? 'เช็กอินเข้างาน' : 'Shift Check-In'}
            </DialogTitle>
            <DialogDescription>
              {isTh
                ? 'เลือกสาขาที่เข้างาน ยืนยันพิกัด GPS และถ่ายรูปหน้างานเพื่อเริ่มกะ'
                : 'Select your branch, verify GPS, and take a check-in photo.'}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className='space-y-5'>
            {/* Step 1: Branch Select (Primary) + Optional QR Scan */}
            <div className='space-y-3'>
              <div className='flex items-center justify-between gap-2'>
                <span className='text-supporting font-semibold text-foreground'>
                  1. {isTh ? 'เลือกสาขาที่เข้างาน' : 'Select Branch'}
                </span>
                {qrToken ? (
                  <StatusBadge
                    status={{
                      label: isTh ? 'สแกน QR แล้ว' : 'QR Scanned',
                      tone: 'success',
                      icon: 'check',
                    }}
                  />
                ) : selectedBranch ? (
                  <StatusBadge
                    status={{
                      label: isTh ? 'เลือกสาขาแล้ว' : 'Selected',
                      tone: 'success',
                      icon: 'check',
                    }}
                  />
                ) : null}
              </div>

              {branches.length > 0 && (
                <div className='space-y-1.5'>
                  <label
                    htmlFor='maid-branch-select'
                    className='flex items-center gap-1.5 text-caption font-semibold text-muted-foreground'
                  >
                    <Building2 className='size-4' strokeWidth={2} aria-hidden />
                    {isTh
                      ? `สาขาที่คุณดูแล (${branches.length} สาขา)`
                      : `Assigned Branch (${branches.length})`}
                  </label>
                  <Select
                    value={selectedBranchId}
                    onValueChange={(value) => {
                      if (value !== selectedBranchId) {
                        setQrToken('');
                        setResolvedQrBranch(null);
                      }
                      setSelectedBranchId(value);
                      setFormError(null);
                    }}
                  >
                    <SelectTrigger id='maid-branch-select'>
                      <SelectValue
                        placeholder={
                          isTh ? 'เลือกสาขาที่เข้างาน' : 'Select branch'
                        }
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
                    <p className='text-caption text-muted-foreground tabular-nums'>
                      {selectedBranch.address
                        ? `${selectedBranch.address} • `
                        : ''}
                      {isTh
                        ? `รัศมีเช็กอิน ±${selectedBranch.checkinRadiusMeters} ม.`
                        : `Allowed radius ±${selectedBranch.checkinRadiusMeters} m`}
                    </p>
                  )}
                </div>
              )}

              <div className='flex items-center gap-2'>
                <Button
                  type='button'
                  variant='secondary'
                  size='sm'
                  disabled={Boolean(busyStep)}
                  onClick={handleScanQr}
                  className='flex-1'
                >
                  <QrCode className='size-4' strokeWidth={2} aria-hidden />
                  {qrToken
                    ? isTh
                      ? 'สแกน QR สาขาใหม่'
                      : 'Re-scan Branch QR'
                    : isTh
                      ? 'หรือสแกน QR สาขา (ไม่บังคับ)'
                      : 'Or Scan Branch QR (Optional)'}
                </Button>
                {qrToken && (
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={Boolean(busyStep)}
                    onClick={() => {
                      setQrToken('');
                      setResolvedQrBranch(null);
                    }}
                  >
                    {isTh ? 'ล้าง QR' : 'Clear'}
                  </Button>
                )}
              </div>
            </div>

            {/* Step 2: GPS Cross-Check */}
            <div className='space-y-2'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-supporting font-semibold text-foreground'>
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
                type='button'
                variant='outline'
                size='lg'
                disabled={Boolean(busyStep)}
                onClick={handleGetLocation}
                className='w-full'
              >
                <MapPin className='size-5' strokeWidth={2} aria-hidden />
                {coords
                  ? `${isTh ? 'อัปเดตพิกัด GPS' : 'Refresh GPS'} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`
                  : isTh
                    ? 'ดึงพิกัด GPS ปัจจุบัน'
                    : 'Capture Current GPS Location'}
              </Button>

              {coords && selectedBranch && (
                <div className='space-y-2'>
                  <p className='text-caption text-muted-foreground tabular-nums'>
                    {isTh
                      ? `ความแม่นยำ ±${coords.accuracy} ม. • ห่างจาก "${selectedBranch.name}" ${distanceToBranch} ม. (อนุญาต ±${selectedBranch.checkinRadiusMeters} ม.)`
                      : `Accuracy ±${coords.accuracy}m • Distance from "${selectedBranch.name}": ${distanceToBranch}m (allowed ±${selectedBranch.checkinRadiusMeters}m)`}
                  </p>
                  {isWithinGeofence === false && (
                    <Alert tone='warning'>
                      {isTh
                        ? `พิกัดห่างจากสาขา "${selectedBranch.name}" เกินระยะ (±${selectedBranch.checkinRadiusMeters} ม.) กรุณาตรวจสอบว่าเลือกสาขาถูกต้อง หรือกรอกหมายเหตุด้านล่าง`
                        : `Location is outside "${selectedBranch.name}" (±${selectedBranch.checkinRadiusMeters}m). Check branch selection or enter a note below.`}
                    </Alert>
                  )}
                </div>
              )}
            </div>

            {/* Step 3: Selfie Photo */}
            <div className='space-y-2'>
              <div className='flex items-center justify-between gap-2'>
                <span className='text-supporting font-semibold text-foreground'>
                  3.{' '}
                  {isTh ? 'ถ่ายรูป Selfie กับหน้างาน' : 'Check-In Selfie Photo'}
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

              <p className='text-caption text-muted-foreground'>
                {isTh
                  ? 'ย่อขนาดอัตโนมัติไม่เกิน 200 KB (WebP) สามารถถ่ายใหม่หรือลบรูปได้'
                  : 'Auto-compressed to max 200 KB (WebP). You can retake or remove.'}
              </p>

              {!photoPreview ? (
                <Button
                  type='button'
                  variant='outline'
                  size='lg'
                  disabled={Boolean(busyStep)}
                  onClick={handleCapturePhoto}
                  className='w-full'
                >
                  <Camera className='size-5' strokeWidth={2} aria-hidden />
                  {isTh ? 'ถ่ายรูป Selfie กับหน้างาน' : 'Take Check-In Photo'}
                </Button>
              ) : (
                <div className='overflow-hidden rounded-lg border border-border bg-muted'>
                  <div className='flex items-center justify-center bg-muted p-2'>
                    <img
                      src={photoPreview}
                      alt={
                        isTh
                          ? 'ตัวอย่างรูปเช็กอินหน้างาน'
                          : 'Check-in photo preview'
                      }
                      className='max-h-64 w-full rounded-md object-contain'
                    />
                  </div>
                  <div className='flex flex-wrap items-center justify-between gap-2 border-t border-border bg-paper px-3 py-2'>
                    <span className='text-caption text-muted-foreground tabular-nums'>
                      {photoSizeBytes
                        ? `${formatFileSizeKb(photoSizeBytes)} / 200 KB`
                        : 'WebP'}
                    </span>
                    <div className='flex items-center gap-2'>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        disabled={Boolean(busyStep)}
                        onClick={handleCapturePhoto}
                      >
                        <RefreshCw
                          className='size-4'
                          strokeWidth={2}
                          aria-hidden
                        />
                        {isTh ? 'ถ่ายใหม่' : 'Retake'}
                      </Button>
                      <Button
                        type='button'
                        variant='destructive'
                        size='sm'
                        disabled={Boolean(busyStep)}
                        onClick={handleRemovePhoto}
                      >
                        <Trash2
                          className='size-4'
                          strokeWidth={2}
                          aria-hidden
                        />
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
                htmlFor='override-reason'
                className='mb-1.5 block text-supporting font-semibold text-foreground'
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
                id='override-reason'
                type='text'
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder={
                  isTh
                    ? 'เช่น สัญญาณ GPS ในอาคารคลาดเคลื่อน'
                    : 'e.g. Indoor GPS drift near back door'
                }
              />
            </div>

            {formError && (
              <div ref={formErrorRef}>
                <Alert tone='error'>{formError}</Alert>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={Boolean(busyStep)}
              onClick={() => setCheckInOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type='button'
              size='default'
              disabled={Boolean(busyStep)}
              aria-busy={Boolean(busyStep)}
              onClick={handleCheckIn}
            >
              {busyStep ? (
                <Loader2
                  className='size-5 animate-spin'
                  strokeWidth={2}
                  aria-hidden
                />
              ) : (
                <CheckCircle2 className='size-5' strokeWidth={2} aria-hidden />
              )}
              {busyStep ?? (isTh ? 'ยืนยันลงเวลาเข้างาน' : 'Confirm Check-In')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Check-Out Confirm Modal */}
      <Dialog open={checkOutOpen} onOpenChange={setCheckOutOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>
              {isTh
                ? 'ยืนยันการเช็กเอาต์ใช่หรือไม่'
                : 'Confirm Shift Check-Out?'}
            </DialogTitle>
            <DialogDescription>
              {isTh
                ? 'กรุณาตรวจสอบรายละเอียดกะงานก่อนลงเวลาออกงาน'
                : 'Review your shift summary before checking out.'}
            </DialogDescription>
          </DialogHeader>

          {activeShift &&
            (() => {
              const duration = formatWorkedDuration(
                activeShift.checkInAtIso,
                Date.now(),
                isTh,
              );
              return (
                <DialogBody className='space-y-3'>
                  <div className='rounded-md border border-border bg-background p-4 space-y-2'>
                    <div className='flex items-center justify-between gap-2 text-supporting'>
                      <span className='text-muted-foreground'>
                        {t.common.branch}
                      </span>
                      <span className='font-semibold text-foreground'>
                        {activeShift.branchName}
                      </span>
                    </div>
                    <div className='flex items-center justify-between gap-2 text-supporting'>
                      <span className='text-muted-foreground'>
                        {t.maid.checkedInAt}
                      </span>
                      <span className='font-semibold text-foreground tabular-nums'>
                        {formatTime(activeShift.checkInAtIso, locale)}
                      </span>
                    </div>
                    <div className='flex items-center justify-between gap-2 border-t border-border pt-2.5 text-supporting'>
                      <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                        <Clock
                          className='size-4 text-primary-strong'
                          strokeWidth={2}
                          aria-hidden
                        />
                        {isTh ? 'เวลาทำงานทั้งหมด' : 'Total Worked Time'}
                      </span>
                      <span className='font-semibold text-primary-strong tabular-nums'>
                        {duration.human} ({duration.hoursDecimal}{' '}
                        {isTh ? 'ชม.' : 'hrs'})
                      </span>
                    </div>
                  </div>
                  {checkOutError && (
                    <div ref={checkOutErrorRef}>
                      <Alert tone='error'>{checkOutError}</Alert>
                    </div>
                  )}
                </DialogBody>
              );
            })()}

          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={Boolean(busyStep)}
              onClick={() => setCheckOutOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type='button'
              variant='default'
              size='default'
              disabled={Boolean(busyStep)}
              aria-busy={Boolean(busyStep)}
              onClick={handleQuickCheckOut}
            >
              {busyStep ? (
                <Loader2
                  className='size-5 animate-spin'
                  strokeWidth={2}
                  aria-hidden
                />
              ) : (
                <LogOut className='size-5' strokeWidth={2} aria-hidden />
              )}
              {busyStep ?? (isTh ? 'ยืนยันเช็กเอาต์' : 'Confirm Check-Out')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 3: Staff Profile Modal (from ⋮ menu) */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>
              {isTh ? 'ข้อมูลส่วนตัว' : 'Staff Profile'}
            </DialogTitle>
            <DialogDescription>
              {isTh
                ? 'รายละเอียดบัญชีและสาขาที่คุณดูแล'
                : 'Your account and assigned branches.'}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className='space-y-4'>
            <div className='rounded-md border border-border bg-background p-3.5'>
              <p className='text-caption text-muted-foreground'>
                {t.auth.fullName}
              </p>
              <p className='mt-0.5 text-body font-semibold text-foreground'>
                {displayName || t.common.maid}
              </p>
            </div>

            <div className='space-y-2'>
              <p className='text-supporting font-semibold text-foreground'>
                {isTh
                  ? `สาขาที่ได้รับมอบหมาย (${branches.length})`
                  : `Assigned Branches (${branches.length})`}
              </p>
              {branches.length === 0 ? (
                <p className='text-supporting text-muted-foreground'>
                  {isTh
                    ? 'ยังไม่มีสาขาที่ได้รับมอบหมาย'
                    : 'No branches assigned yet.'}
                </p>
              ) : (
                <ul className='space-y-2'>
                  {branches.map((branch) => (
                    <li
                      key={branch.id}
                      className='rounded-md border border-border bg-paper p-3'
                    >
                      <p className='text-supporting font-semibold text-foreground'>
                        {branch.name}
                      </p>
                      <p className='mt-0.5 text-caption text-muted-foreground tabular-nums'>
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
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => setProfileOpen(false)}
            >
              {isTh ? 'ปิด' : 'Close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
