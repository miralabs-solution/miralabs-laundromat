'use client';

import { ArrowLeft, Camera, Check, Clock, Loader2, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { SupplyLevel } from '@laundro/mod-ops';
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
import { Input, Textarea } from '@/components/ui/input';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { formatTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { localizeMaidError } from '@/lib/maid-errors';
import { uploadMaidPhoto } from '@/lib/maid-upload';
import { submitShiftReportAction } from '../actions';

export interface ChecklistTemplateView {
  id: string;
  title: string;
  requiresPhoto: boolean;
}

interface ItemDraft {
  isChecked: boolean;
  photoKey: string | null;
  previewUrl?: string;
  note: string;
}

interface ChecklistDraftState {
  items: Record<string, ItemDraft>;
  waterMeter: string;
  electricMeter: string;
  gasLevel: SupplyLevel;
  detergentLevel: SupplyLevel;
  notes: string;
  checkOutPhotoKey: string | null;
}

function formatWorkedDuration(
  checkInAtIso: string,
  nowMs: number,
  isTh: boolean
): { human: string; hoursDecimal: string } {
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

export function ShiftChecklistClient({
  attendanceLogId,
  branchId,
  branchName,
  checkInAtIso,
  templates,
}: {
  attendanceLogId: string;
  branchId: string;
  branchName: string;
  checkInAtIso: string;
  templates: ChecklistTemplateView[];
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const device = useMemo(() => createWebDeviceAdapter(), []);
  const draftStorageKey = `laundro_shift_draft_${attendanceLogId}`;

  const supplyOptions: Array<{ value: SupplyLevel; label: string }> = [
    { value: 'normal', label: isTh ? 'ปกติ' : 'Normal' },
    { value: 'low', label: isTh ? 'ใกล้หมด' : 'Low' },
    { value: 'empty', label: isTh ? 'หมด' : 'Empty' },
  ];

  const [items, setItems] = useState<Record<string, ItemDraft>>(() => {
    const initial: Record<string, ItemDraft> = {};
    for (const tpl of templates) {
      initial[tpl.id] = { isChecked: false, photoKey: null, note: '' };
    }
    return initial;
  });
  const [waterMeter, setWaterMeter] = useState('');
  const [electricMeter, setElectricMeter] = useState('');
  const [gasLevel, setGasLevel] = useState<SupplyLevel>('normal');
  const [detergentLevel, setDetergentLevel] = useState<SupplyLevel>('normal');
  const [notes, setNotes] = useState('');
  const [checkOutPhotoKey, setCheckOutPhotoKey] = useState<string | null>(null);
  const [checkOutPreview, setCheckOutPreview] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmOpenedAtMs, setConfirmOpenedAtMs] = useState<number>(0);

  const errorRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<ChecklistDraftState>;
      if (saved.items) setItems((prev) => ({ ...prev, ...saved.items }));
      if (typeof saved.waterMeter === 'string') setWaterMeter(saved.waterMeter);
      if (typeof saved.electricMeter === 'string') setElectricMeter(saved.electricMeter);
      if (saved.gasLevel) setGasLevel(saved.gasLevel);
      if (saved.detergentLevel) setDetergentLevel(saved.detergentLevel);
      if (typeof saved.notes === 'string') setNotes(saved.notes);
      if (saved.checkOutPhotoKey) setCheckOutPhotoKey(saved.checkOutPhotoKey);
    } catch {
      // Ignore invalid draft
    }
  }, [draftStorageKey]);

  useEffect(() => {
    try {
      const serializableItems: Record<string, ItemDraft> = {};
      for (const [id, item] of Object.entries(items)) {
        serializableItems[id] = {
          isChecked: item.isChecked,
          photoKey: item.photoKey,
          note: item.note,
        };
      }
      const payload: ChecklistDraftState = {
        items: serializableItems,
        waterMeter,
        electricMeter,
        gasLevel,
        detergentLevel,
        notes,
        checkOutPhotoKey,
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    items,
    waterMeter,
    electricMeter,
    gasLevel,
    detergentLevel,
    notes,
    checkOutPhotoKey,
  ]);

  const showError = (message: string, scrollTarget?: HTMLElement | null) => {
    setError(message);
    toast.error(message);
    requestAnimationFrame(() => {
      (scrollTarget ?? errorRef.current)?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const toggleItem = (templateId: string) => {
    setItems((prev) => {
      const current = prev[templateId] ?? { isChecked: false, photoKey: null, note: '' };
      return {
        ...prev,
        [templateId]: { ...current, isChecked: !current.isChecked },
      };
    });
  };

  const handleItemPhoto = async (templateId: string) => {
    setError(null);
    setBusyLabel(isTh ? 'กำลังอัปโหลดรูป…' : 'Uploading item photo…');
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

      const fileKey = await uploadMaidPhoto({
        blob: captured.blob,
        branchId,
        filename: 'checklist.webp',
        locale,
      });

      setItems((prev) => {
        const current = prev[templateId] ?? { isChecked: false, photoKey: null, note: '' };
        if (current.previewUrl) {
          URL.revokeObjectURL(current.previewUrl);
        }
        return {
          ...prev,
          [templateId]: {
            ...current,
            isChecked: true,
            photoKey: fileKey,
            previewUrl: captured.previewUrl,
          },
        };
      });
      capturedPreviewUrl = null;
      toast.success(isTh ? 'อัปโหลดรูปยืนยันเรียบร้อยแล้ว' : 'Item photo uploaded.');
    } catch (err) {
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
      }
      showError(
        localizeMaidError(
          err,
          locale,
          isTh ? 'อัปโหลดรูปไม่สำเร็จ' : 'Failed to upload item photo.'
        )
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCheckOutPhoto = async () => {
    setError(null);
    setBusyLabel(isTh ? 'กำลังอัปโหลดรูปสรุปปิดกะ…' : 'Uploading checkout photo…');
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

      const fileKey = await uploadMaidPhoto({
        blob: captured.blob,
        branchId,
        filename: 'checkout.webp',
        locale,
      });
      if (checkOutPreview) {
        URL.revokeObjectURL(checkOutPreview);
      }
      setCheckOutPreview(captured.previewUrl);
      setCheckOutPhotoKey(fileKey);
      capturedPreviewUrl = null;
      toast.success(isTh ? 'อัปโหลดรูปสรุปปิดกะแล้ว' : 'Checkout summary photo uploaded.');
    } catch (err) {
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
      }
      showError(
        localizeMaidError(
          err,
          locale,
          isTh ? 'อัปโหลดรูปไม่สำเร็จ' : 'Failed to upload checkout photo.'
        )
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const checkedCount = useMemo(
    () => templates.filter((tpl) => Boolean(items[tpl.id]?.isChecked)).length,
    [templates, items]
  );
  const uncheckedCount = templates.length - checkedCount;
  const missingRequiredPhotosOnChecked = useMemo(
    () =>
      templates.filter(
        (tpl) =>
          tpl.requiresPhoto &&
          Boolean(items[tpl.id]?.isChecked) &&
          !items[tpl.id]?.photoKey
      ),
    [templates, items]
  );
  const uncheckedRequiringPhotoCount = useMemo(
    () =>
      templates.filter(
        (tpl) =>
          tpl.requiresPhoto &&
          !items[tpl.id]?.isChecked &&
          !items[tpl.id]?.photoKey
      ).length,
    [templates, items]
  );

  const handleOpenConfirm = () => {
    setError(null);

    if (missingRequiredPhotosOnChecked.length > 0) {
      const firstMissing = missingRequiredPhotosOnChecked[0]!;
      showError(
        isTh
          ? `กรุณาถ่ายรูปยืนยันสำหรับรายการ "${firstMissing.title}" ก่อนส่งรายงาน`
          : `Please attach a required photo for "${firstMissing.title}" before submitting.`,
        itemRefs.current[firstMissing.id]
      );
      return;
    }

    if (waterMeter.trim() && (Number.isNaN(Number(waterMeter)) || Number(waterMeter) < 0)) {
      showError(
        isTh
          ? 'เลขมิเตอร์น้ำต้องเป็นตัวเลขที่ไม่ติดลบ'
          : 'Water meter reading must be a non-negative number.'
      );
      return;
    }

    if (
      electricMeter.trim() &&
      (Number.isNaN(Number(electricMeter)) || Number(electricMeter) < 0)
    ) {
      showError(
        isTh
          ? 'เลขมิเตอร์ไฟต้องเป็นตัวเลขที่ไม่ติดลบ'
          : 'Electric meter reading must be a non-negative number.'
      );
      return;
    }

    setConfirmOpenedAtMs(Date.now());
    setConfirmOpen(true);
  };

  const handleConfirmedSubmit = async () => {
    setError(null);
    setBusyLabel(t.maid.submitting);
    try {
      const result = await submitShiftReportAction({
        attendanceLogId,
        items: templates.map((tpl) => {
          const draft = items[tpl.id];
          return {
            templateId: tpl.id,
            isChecked: Boolean(draft?.isChecked),
            photoKey: draft?.photoKey ?? null,
            note: draft?.note || null,
          };
        }),
        waterMeter: waterMeter.trim() || null,
        electricMeter: electricMeter.trim() || null,
        gasLevel,
        detergentLevel,
        notes: notes.trim() || null,
        checkOutPhotoKey,
      });

      if (result.error) {
        setConfirmOpen(false);
        showError(localizeMaidError(result.error, locale));
        return;
      }

      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // ignore
      }
      setConfirmOpen(false);
      toast.success(
        isTh
          ? 'ส่งรายงานประจำกะและเช็กเอาต์ออกงานเรียบร้อยแล้ว'
          : 'Shift report submitted and checked out.'
      );
      router.push('/maid');
      router.refresh();
    } catch (err) {
      setConfirmOpen(false);
      showError(
        localizeMaidError(
          err,
          locale,
          isTh
            ? 'ส่งรายงานไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
            : 'Unable to submit shift report. Please check your connection and try again.'
        )
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const shiftDuration =
    confirmOpenedAtMs > 0
      ? formatWorkedDuration(checkInAtIso, confirmOpenedAtMs, isTh)
      : null;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{branchName}</p>
          <h1 className="mt-0.5 text-title text-foreground">{t.maid.checklistTitle}</h1>
        </div>
        <Link href="/maid" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
          <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
          {t.common.back}
        </Link>
      </div>

      {/* Checklist Items */}
      <section className="space-y-3">
        {templates.length === 0 ? (
          <Card>
            <p className="text-supporting text-muted-foreground">{t.checklists.noItems}</p>
          </Card>
        ) : (
          templates.map((tpl) => {
            const draft = items[tpl.id] ?? { isChecked: false, photoKey: null, note: '' };
            return (
              <div
                key={tpl.id}
                ref={(el) => {
                  itemRefs.current[tpl.id] = el;
                }}
                className={`rounded-lg border p-4 transition-colors duration-150 ${
                  draft.isChecked
                    ? 'border-primary bg-ice/40'
                    : 'border-border bg-paper'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(tpl.id)}
                  className="flex min-h-[44px] w-full items-center gap-3 text-left"
                >
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-md border ${
                      draft.isChecked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-paper text-transparent'
                    }`}
                  >
                    <Check className="size-4" strokeWidth={2.5} aria-hidden />
                  </span>
                  <div className="flex-1">
                    <p className="text-body font-semibold text-foreground">{tpl.title}</p>
                    {tpl.requiresPhoto && (
                      <p className="mt-0.5 text-caption font-semibold text-warning">
                        {t.checklists.photoRequiredBadge}
                      </p>
                    )}
                  </div>
                </button>

                <div className="mt-3 flex items-center justify-between gap-2 pl-9">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={Boolean(busyLabel)}
                    onClick={() => handleItemPhoto(tpl.id)}
                  >
                    <Camera className="size-4" strokeWidth={2} aria-hidden />
                    {draft.photoKey
                      ? isTh
                        ? 'ถ่ายรูปใหม่'
                        : 'Retake Photo'
                      : isTh
                        ? 'ถ่ายรูปยืนยัน'
                        : 'Add Photo'}
                  </Button>
                  {draft.photoKey && (
                    <StatusBadge
                      status={{
                        label: isTh ? 'อัปโหลดแล้ว' : 'Uploaded',
                        tone: 'success',
                        icon: 'check',
                      }}
                    />
                  )}
                </div>

                {draft.previewUrl && (
                  <div className="mt-3 pl-9">
                    <img
                      src={draft.previewUrl}
                      alt={tpl.title}
                      className="h-32 w-full rounded-md border border-border object-cover"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Meters & Supply Levels */}
      <Card className="space-y-4">
        <h2 className="text-section text-foreground">{t.maid.metersTitle}</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="water-meter"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {t.maid.waterMeter}
            </label>
            <Input
              id="water-meter"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={waterMeter}
              onChange={(e) => setWaterMeter(e.target.value)}
              placeholder="0.00"
              className="tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="electric-meter"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {t.maid.electricMeter}
            </label>
            <Input
              id="electric-meter"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={electricMeter}
              onChange={(e) => setElectricMeter(e.target.value)}
              placeholder="0.00"
              className="tabular-nums"
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-supporting font-semibold text-foreground">
            {t.maid.gasLevel}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {supplyOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGasLevel(opt.value)}
                className={`min-h-[48px] rounded-md border text-supporting font-semibold transition-colors duration-150 ${
                  gasLevel === opt.value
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
          <span className="mb-1.5 block text-supporting font-semibold text-foreground">
            {t.maid.detergentLevel}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {supplyOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDetergentLevel(opt.value)}
                className={`min-h-[48px] rounded-md border text-supporting font-semibold transition-colors duration-150 ${
                  detergentLevel === opt.value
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
            htmlFor="shift-notes"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.notes} ({t.common.optional})
          </label>
          <Textarea
            id="shift-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isTh ? 'ปัญหาหรือข้อสังเกตเพิ่มเติม…' : 'Any issues or observations…'
            }
          />
        </div>

        <div>
          <Button
            variant="outline"
            disabled={Boolean(busyLabel)}
            onClick={handleCheckOutPhoto}
            className="w-full"
          >
            <Camera className="size-5" strokeWidth={2} aria-hidden />
            {checkOutPhotoKey
              ? isTh
                ? 'ถ่ายรูปสภาพร้านปิดกะใหม่ ✓'
                : 'Retake Checkout Summary Photo ✓'
              : isTh
                ? 'ถ่ายรูปสภาพร้านปิดกะ (ไม่บังคับ)'
                : 'Take Checkout Summary Photo (Optional)'}
          </Button>
          {checkOutPreview && (
            <img
              src={checkOutPreview}
              alt="Checkout summary"
              className="mt-2 h-36 w-full rounded-md border border-border object-cover"
            />
          )}
        </div>
      </Card>

      {error && (
        <div ref={errorRef}>
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      <Button
        size="lg"
        disabled={Boolean(busyLabel)}
        aria-busy={Boolean(busyLabel)}
        onClick={handleOpenConfirm}
        className="w-full"
      >
        {busyLabel ? (
          <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
        ) : (
          <LogOut className="size-5" strokeWidth={2} aria-hidden />
        )}
        {busyLabel ??
          (isTh ? 'ส่งรายงานและเช็กเอาต์ออกงาน' : 'Submit Report & Check Out')}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent closeLabel={t.common.cancel}>
          <DialogHeader>
            <DialogTitle>
              {isTh
                ? 'ยืนยันส่งรายงานและเช็กเอาต์ออกงาน?'
                : 'Submit Report & Check Out?'}
            </DialogTitle>
            <DialogDescription>
              {isTh
                ? 'เมื่อยืนยัน ระบบจะบันทึกรายงานประจำกะและเช็กเอาต์ออกงานทันที'
                : 'Confirming will save your shift report and immediately check you out of this shift.'}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-3">
            <div className="space-y-2 rounded-md border border-border bg-background p-4 text-supporting">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.common.branch}</span>
                <span className="font-semibold text-foreground">{branchName}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.maid.checkedInAt}</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatTime(checkInAtIso, locale)}
                </span>
              </div>
              {shiftDuration && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="size-4 text-primary-strong" strokeWidth={2} aria-hidden />
                    {isTh ? 'ระยะเวลาทำงาน' : 'Shift Duration'}
                  </span>
                  <span className="font-semibold text-primary-strong tabular-nums">
                    {shiftDuration.human} ({shiftDuration.hoursDecimal}{' '}
                    {isTh ? 'ชม.' : 'hrs'})
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-muted-foreground">
                  {isTh ? 'รายการตรวจที่ทำแล้ว' : 'Completed Checklist Items'}
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {checkedCount}/{templates.length}{' '}
                  {isTh ? 'รายการ' : 'items'}
                </span>
              </div>
              {uncheckedCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {isTh ? 'รายการที่ยังไม่ติ๊ก' : 'Unchecked Items'}
                  </span>
                  <span className="font-semibold text-warning tabular-nums">
                    {uncheckedCount} {isTh ? 'รายการ' : 'items'}
                  </span>
                </div>
              )}
              {uncheckedRequiringPhotoCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    {isTh
                      ? 'รายการบังคับถ่ายรูปที่ยังไม่ได้แนบ'
                      : 'Unchecked Photo-Required Items'}
                  </span>
                  <span className="font-semibold text-warning tabular-nums">
                    {uncheckedRequiringPhotoCount} {isTh ? 'รายการ' : 'items'}
                  </span>
                </div>
              )}
            </div>

            {templates.length > 0 && checkedCount === 0 && (
              <Alert tone="warning">
                {isTh
                  ? 'คุณยังไม่ได้ติ๊กรายการเช็กลิสต์เลยแม้แต่รายการเดียว กรุณาตรวจสอบว่าต้องการส่งรายงานและเช็กเอาต์จริงหรือไม่'
                  : 'You have not checked any checklist items yet. Please confirm if you still want to submit and check out.'}
              </Alert>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="default"
              disabled={Boolean(busyLabel)}
              onClick={() => setConfirmOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              size="default"
              disabled={Boolean(busyLabel)}
              aria-busy={Boolean(busyLabel)}
              onClick={handleConfirmedSubmit}
            >
              {busyLabel ? (
                <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <LogOut className="size-5" strokeWidth={2} aria-hidden />
              )}
              {busyLabel ??
                (isTh ? 'ยืนยันส่งและเช็กเอาต์' : 'Confirm & Check Out')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
