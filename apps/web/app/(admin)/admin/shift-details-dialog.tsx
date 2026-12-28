'use client';

import {
  CheckCircle2,
  Circle,
  Droplets,
  ExternalLink,
  Eye,
  Flame,
  Gauge,
  ImageOff,
  Loader2,
  MapPin,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime, formatTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { getShiftStatusMeta, type StatusDescriptor } from '@/lib/status';
import { getShiftDetailsAction, type ShiftDetailsView } from './actions';

function getSupplyLevelMeta(
  level: string | null,
  locale: 'th' | 'en'
): StatusDescriptor {
  const isTh = locale === 'th';
  switch (level) {
    case 'normal':
      return { label: isTh ? 'ปกติ' : 'Normal', tone: 'success', icon: 'check' };
    case 'low':
      return { label: isTh ? 'ใกล้หมด' : 'Low', tone: 'warning', icon: 'alert' };
    case 'empty':
      return { label: isTh ? 'หมดแล้ว' : 'Empty', tone: 'error', icon: 'error' };
    default:
      return { label: isTh ? 'ไม่ระบุ' : 'Not recorded', tone: 'neutral', icon: 'circle' };
  }
}

function SafePhotoCard({
  url,
  label,
  fallbackText,
  openLabel,
}: {
  url: string | null;
  label: string;
  fallbackText: string;
  openLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="space-y-1.5">
      <p className="text-caption font-semibold text-muted-foreground">{label}</p>
      {url && !failed ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="group relative block overflow-hidden rounded-md border border-border bg-muted"
          aria-label={`${openLabel}: ${label}`}
        >
          <img
            src={url}
            alt={label}
            onError={() => setFailed(true)}
            className="h-36 w-full object-cover transition-transform duration-150 group-hover:scale-[1.02]"
          />
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-foreground/75 px-2 py-0.5 text-caption font-semibold text-paper">
            <ExternalLink className="size-3" strokeWidth={2} aria-hidden />
            {openLabel}
          </span>
        </a>
      ) : (
        <div className="flex h-36 flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-muted/40 px-3 text-center text-caption text-muted-foreground">
          <ImageOff className="size-5" strokeWidth={2} aria-hidden />
          <span>{fallbackText}</span>
        </div>
      )}
    </div>
  );
}

function SafeChecklistPhotoThumb({
  url,
  alt,
  fallbackLabel,
}: {
  url: string;
  alt: string;
  fallbackLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        title={fallbackLabel}
        aria-label={fallbackLabel}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-dashed border-border bg-muted/40 text-muted-foreground"
      >
        <ImageOff className="size-4" strokeWidth={2} aria-hidden />
      </span>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="shrink-0 overflow-hidden rounded border border-border"
    >
      <img
        src={url}
        alt={alt}
        onError={() => setFailed(true)}
        className="h-14 w-14 object-cover"
      />
    </a>
  );
}

export function ShiftDetailsButton({
  attendanceLogId,
  branchName,
  staffName,
}: {
  attendanceLogId: string;
  branchName: string;
  staffName: string;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<ShiftDetailsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadDetails = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await getShiftDetailsAction(attendanceLogId);
        if (res.error || !res.details) {
          setError(
            res.error ??
              (isTh ? 'ไม่สามารถโหลดรายละเอียดกะงานได้' : 'Unable to load shift details.')
          );
          return;
        }
        setDetails(res.details);
      } catch {
        setError(
          isTh
            ? 'เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่'
            : 'Network error while loading shift details.'
        );
      }
    });
  };

  const handleOpen = () => {
    setOpen(true);
    loadDetails();
  };

  const shiftState = details
    ? details.attendance.checkOutAtIso
      ? 'completed'
      : 'on_shift'
    : 'on_shift';

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpen}
        aria-label={`${isTh ? 'ดูรายละเอียดกะงาน' : 'View shift details'} — ${branchName} (${staffName})`}
      >
        <Eye className="size-4" strokeWidth={2} aria-hidden />
        {t.common.view}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl" closeLabel={t.common.close}>
          <DialogHeader>
            <DialogTitle>
              {isTh ? 'รายละเอียดกะงาน' : 'Shift Details'} — {branchName}
            </DialogTitle>
            <DialogDescription>{staffName}</DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-5">
            {isPending && !details && (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-supporting text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-primary" strokeWidth={2} aria-hidden />
                <span>{t.common.loading}</span>
              </div>
            )}

            {error && (
              <div className="space-y-3">
                <Alert tone="error">{error}</Alert>
                <Button type="button" variant="outline" size="sm" onClick={loadDetails}>
                  {isTh ? 'ลองโหลดใหม่' : 'Retry'}
                </Button>
              </div>
            )}

            {details && (
              <>
                {/* Attendance Summary */}
                <div className="rounded-md border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-body font-semibold text-foreground">
                      {details.attendance.staffName}
                    </p>
                    <StatusBadge status={getShiftStatusMeta(shiftState, locale)} />
                  </div>
                  <div className="mt-2.5 grid gap-2 text-supporting text-muted-foreground sm:grid-cols-2">
                    <p className="tabular-nums">
                      {isTh ? 'เข้างาน:' : 'Check-in:'}{' '}
                      <strong className="font-semibold text-foreground">
                        {formatDateTime(details.attendance.checkInAtIso, locale)}
                      </strong>
                    </p>
                    <p className="tabular-nums">
                      {isTh ? 'ออกงาน:' : 'Check-out:'}{' '}
                      <strong className="font-semibold text-foreground">
                        {details.attendance.checkOutAtIso
                          ? formatDateTime(details.attendance.checkOutAtIso, locale)
                          : isTh
                            ? 'ยังไม่เช็กเอาต์'
                            : 'Still on shift'}
                      </strong>
                    </p>
                    <p className="inline-flex items-center gap-1.5 tabular-nums sm:col-span-2">
                      <MapPin className="size-4 shrink-0 text-primary" strokeWidth={2} aria-hidden />
                      <span>
                        {isTh ? 'ระยะห่างจากพิกัดร้าน:' : 'GPS Distance:'}{' '}
                        <strong className="font-semibold text-foreground">
                          {details.attendance.distanceMeters} {isTh ? 'ม.' : 'm'}
                        </strong>
                      </span>
                    </p>
                  </div>
                </div>

                {/* Check-in / Check-out Photos */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <SafePhotoCard
                    url={details.attendance.checkInPhotoUrl}
                    label={isTh ? 'รูปถ่ายตอนเช็กอิน' : 'Check-in Photo'}
                    fallbackText={isTh ? 'ไม่มีรูปถ่ายเช็กอิน' : 'No check-in photo'}
                    openLabel={isTh ? 'ดูรูปเต็ม' : 'Open'}
                  />
                  <SafePhotoCard
                    url={details.attendance.checkOutPhotoUrl}
                    label={isTh ? 'รูปถ่ายตอนเช็กเอาต์' : 'Check-out Photo'}
                    fallbackText={
                      details.attendance.checkOutAtIso
                        ? isTh
                          ? 'ไม่ได้แนบรูปตอนเช็กเอาต์'
                          : 'No check-out photo attached'
                        : isTh
                          ? 'รอเช็กเอาต์'
                          : 'Pending check-out'
                    }
                    openLabel={isTh ? 'ดูรูปเต็ม' : 'Open'}
                  />
                </div>

                {/* Shift Report: Meters, Supplies & Checklist */}
                {!details.report ? (
                  <div className="rounded-md border border-dashed border-border p-4 text-center text-supporting text-muted-foreground">
                    {isTh
                      ? 'ยังไม่มีรายงานเช็กลิสต์และมิเตอร์สำหรับกะนี้'
                      : 'No shift checklist or meter report submitted for this shift yet.'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-section text-foreground">
                        {isTh ? 'มิเตอร์และสต็อกหน้าร้าน' : 'Meters & Supplies'}
                      </h3>
                      <span className="text-caption tabular-nums text-muted-foreground">
                        {isTh ? 'ส่งรายงานเวลา' : 'Submitted at'}{' '}
                        {formatTime(details.report.submittedAtIso, locale)}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-md border border-border bg-paper p-3">
                        <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
                          <Droplets className="size-4 text-info" strokeWidth={2} aria-hidden />
                          {t.maid.waterMeter}
                        </p>
                        <p className="mt-1 text-body font-semibold tabular-nums text-foreground">
                          {details.report.waterMeter ?? '—'}
                        </p>
                      </div>

                      <div className="rounded-md border border-border bg-paper p-3">
                        <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
                          <Zap className="size-4 text-warning" strokeWidth={2} aria-hidden />
                          {t.maid.electricMeter}
                        </p>
                        <p className="mt-1 text-body font-semibold tabular-nums text-foreground">
                          {details.report.electricMeter ?? '—'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between rounded-md border border-border bg-paper p-3">
                        <span className="inline-flex items-center gap-1.5 text-supporting font-semibold text-foreground">
                          <Flame className="size-4 text-warning" strokeWidth={2} aria-hidden />
                          {t.maid.gasLevel}
                        </span>
                        <StatusBadge
                          status={getSupplyLevelMeta(details.report.gasLevel, locale)}
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-md border border-border bg-paper p-3">
                        <span className="inline-flex items-center gap-1.5 text-supporting font-semibold text-foreground">
                          <Sparkles className="size-4 text-primary" strokeWidth={2} aria-hidden />
                          {t.maid.detergentLevel}
                        </span>
                        <StatusBadge
                          status={getSupplyLevelMeta(details.report.detergentLevel, locale)}
                        />
                      </div>
                    </div>

                    {details.report.notes && (
                      <div className="rounded-md border border-border bg-background p-3">
                        <p className="text-caption font-semibold text-muted-foreground">
                          {t.common.notes}
                        </p>
                        <p className="mt-1 text-supporting text-foreground">
                          {details.report.notes}
                        </p>
                      </div>
                    )}

                    <div>
                      <h3 className="inline-flex items-center gap-1.5 text-section text-foreground">
                        <Gauge className="size-4 text-primary" strokeWidth={2} aria-hidden />
                        {isTh ? 'รายการเช็กลิสต์ประจำกะ' : 'Shift Checklist Evidence'}
                      </h3>
                      {details.items.length === 0 ? (
                        <p className="mt-2 text-supporting text-muted-foreground">
                          {isTh ? 'ไม่มีรายการเช็กลิสต์ในรายงานนี้' : 'No checklist items recorded.'}
                        </p>
                      ) : (
                        <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                          {details.items.map((item) => (
                            <li key={item.id} className="space-y-2 p-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2">
                                  {item.isChecked ? (
                                    <CheckCircle2
                                      className="mt-0.5 size-5 shrink-0 text-success"
                                      strokeWidth={2}
                                      aria-hidden
                                    />
                                  ) : (
                                    <Circle
                                      className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                                      strokeWidth={2}
                                      aria-hidden
                                    />
                                  )}
                                  <div>
                                    <p className="text-supporting font-semibold text-foreground">
                                      {item.templateTitle}
                                    </p>
                                    {item.note && (
                                      <p className="mt-0.5 text-caption text-muted-foreground">
                                        {item.note}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {item.photoUrl && (
                                  <SafeChecklistPhotoThumb
                                    key={item.photoUrl}
                                    url={item.photoUrl}
                                    alt={item.templateTitle}
                                    fallbackLabel={
                                      isTh ? 'ไม่สามารถโหลดรูปได้' : 'Image unavailable'
                                    }
                                  />
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
