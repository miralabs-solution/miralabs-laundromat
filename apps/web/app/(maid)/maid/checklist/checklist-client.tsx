'use client';

import { ArrowLeft, Camera, Check, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { SupplyLevel } from '@laundro/mod-ops';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { useI18n } from '@/lib/i18n/client';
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

async function uploadPhotoBlob(blob: Blob, branchId: string): Promise<string> {
  const form = new FormData();
  form.append('file', blob, 'checklist.webp');
  form.append('branchId', branchId);

  const res = await fetch('/api/maid/upload', { method: 'POST', body: form });
  const data = (await res.json()) as { fileKey?: string; error?: string };
  if (!res.ok || !data.fileKey) {
    throw new Error(data.error ?? 'Photo upload failed.');
  }
  return data.fileKey;
}

export function ShiftChecklistClient({
  attendanceLogId,
  branchId,
  branchName,
  templates,
}: {
  attendanceLogId: string;
  branchId: string;
  branchName: string;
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
    try {
      const captured = await device.captureCompressedPhoto({ maxWidth: 1280, quality: 0.75 });
      const fileKey = await uploadPhotoBlob(captured.blob, branchId);
      setItems((prev) => {
        const current = prev[templateId] ?? { isChecked: false, photoKey: null, note: '' };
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
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'อัปโหลดรูปไม่สำเร็จ'
            : 'Failed to upload item photo.'
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCheckOutPhoto = async () => {
    setError(null);
    setBusyLabel(isTh ? 'กำลังอัปโหลดรูปสรุปปิดกะ…' : 'Uploading checkout photo…');
    try {
      const captured = await device.captureCompressedPhoto({ maxWidth: 1280, quality: 0.75 });
      setCheckOutPreview(captured.previewUrl);
      const fileKey = await uploadPhotoBlob(captured.blob, branchId);
      setCheckOutPhotoKey(fileKey);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'อัปโหลดรูปไม่สำเร็จ'
            : 'Failed to upload checkout photo.'
      );
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSubmit = async () => {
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
        setError(result.error);
        return;
      }

      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // ignore
      }
      router.push('/maid');
      router.refresh();
    } finally {
      setBusyLabel(null);
    }
  };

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

      {error && <Alert tone="error">{error}</Alert>}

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

      <Button
        size="lg"
        disabled={Boolean(busyLabel)}
        aria-busy={Boolean(busyLabel)}
        onClick={handleSubmit}
        className="w-full"
      >
        {busyLabel && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
        {busyLabel ?? t.maid.submitReport}
      </Button>
    </div>
  );
}
