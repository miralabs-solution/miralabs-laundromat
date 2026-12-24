'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { SupplyLevel } from '@laundro/mod-ops';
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

  // Restore local draft on mount (AC 2.3 offline-safe draft)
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

  // Persist local draft on changes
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
    setBusyLabel(isTh ? 'กำลังอัปโหลดรูป...' : 'Uploading item photo...');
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
    setBusyLabel(isTh ? 'กำลังอัปโหลดรูปสรุปปิดกะ...' : 'Uploading checkout photo...');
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
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {branchName}
          </p>
          <h1 className="mt-0.5 text-xl font-semibold text-[#2D3136]">
            {t.maid.checklistTitle}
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

      {/* Checklist Items */}
      <section className="space-y-3">
        {templates.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 text-sm text-[#646B73]">
            {t.checklists.noItems}
          </div>
        ) : (
          templates.map((tpl) => {
            const draft = items[tpl.id] ?? { isChecked: false, photoKey: null, note: '' };
            return (
              <div
                key={tpl.id}
                className={`rounded-2xl border p-4 transition ${
                  draft.isChecked
                    ? 'border-[#B9D5CE] bg-[#F4FAF8]'
                    : 'border-[#E6E5E0] bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(tpl.id)}
                  className="flex min-h-[44px] w-full items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${
                      draft.isChecked
                        ? 'border-[#3B6E6C] bg-[#3B6E6C] text-white'
                        : 'border-[#CFCFC7] bg-[#FAFAF8] text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[#2D3136]">{tpl.title}</p>
                    {tpl.requiresPhoto && (
                      <p className="mt-0.5 text-[11px] text-[#8C6126]">
                        {t.checklists.photoRequiredBadge}
                      </p>
                    )}
                  </div>
                </button>

                <div className="mt-3 flex items-center justify-between gap-2 pl-10">
                  <button
                    type="button"
                    disabled={Boolean(busyLabel)}
                    onClick={() => handleItemPhoto(tpl.id)}
                    className="min-h-[40px] rounded-xl border border-[#DCDCD5] bg-white px-3.5 text-xs font-medium text-[#2D3136] active:scale-[0.99] disabled:opacity-60"
                  >
                    {draft.photoKey
                      ? isTh
                        ? 'ถ่ายรูปใหม่ ✓'
                        : 'Retake Photo ✓'
                      : isTh
                        ? 'ถ่ายรูปยืนยัน'
                        : 'Add Photo'}
                  </button>
                  {draft.photoKey && (
                    <span className="text-[11px] font-medium text-[#2D5A52]">
                      {isTh ? 'อัปโหลดแล้ว' : 'Uploaded'}
                    </span>
                  )}
                </div>

                {draft.previewUrl && (
                  <div className="mt-2.5 pl-10">
                    <img
                      src={draft.previewUrl}
                      alt={tpl.title}
                      className="h-28 w-full rounded-xl border border-[#E6E5E0] object-cover"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Meters & Supply Levels */}
      <section className="space-y-4 rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-[#2D3136]">{t.maid.metersTitle}</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="water-meter" className="block text-xs font-medium text-[#646B73]">
              {t.maid.waterMeter}
            </label>
            <input
              id="water-meter"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={waterMeter}
              onChange={(e) => setWaterMeter(e.target.value)}
              placeholder="0.00"
              className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-3 text-base"
            />
          </div>
          <div>
            <label
              htmlFor="electric-meter"
              className="block text-xs font-medium text-[#646B73]"
            >
              {t.maid.electricMeter}
            </label>
            <input
              id="electric-meter"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={electricMeter}
              onChange={(e) => setElectricMeter(e.target.value)}
              placeholder="0.00"
              className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-3 text-base"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-[#646B73]">{t.maid.gasLevel}</span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {supplyOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGasLevel(opt.value)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                  gasLevel === opt.value
                    ? 'border-[#3B6E6C] bg-[#3B6E6C] text-white'
                    : 'border-[#DCDCD5] bg-[#FAFAF8] text-[#2D3136]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-[#646B73]">
            {t.maid.detergentLevel}
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {supplyOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDetergentLevel(opt.value)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                  detergentLevel === opt.value
                    ? 'border-[#3B6E6C] bg-[#3B6E6C] text-white'
                    : 'border-[#DCDCD5] bg-[#FAFAF8] text-[#2D3136]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="shift-notes" className="block text-xs font-medium text-[#646B73]">
            {t.common.notes} ({t.common.optional})
          </label>
          <textarea
            id="shift-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isTh ? 'ปัญหาหรือข้อสังเกตเพิ่มเติม...' : 'Any issues or observations...'
            }
            className="mt-1 w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] p-3 text-sm"
          />
        </div>

        <div>
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={handleCheckOutPhoto}
            className="min-h-[48px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-xs font-medium text-[#2D3136]"
          >
            {checkOutPhotoKey
              ? isTh
                ? 'ถ่ายรูปสภาพร้านปิดกะใหม่ ✓'
                : 'Retake Checkout Summary Photo ✓'
              : isTh
                ? 'ถ่ายรูปสภาพร้านปิดกะ (ไม่บังคับ)'
                : 'Take Checkout Summary Photo (Optional)'}
          </button>
          {checkOutPreview && (
            <img
              src={checkOutPreview}
              alt="Checkout summary"
              className="mt-2 h-32 w-full rounded-xl border border-[#E6E5E0] object-cover"
            />
          )}
        </div>
      </section>

      <button
        type="button"
        disabled={Boolean(busyLabel)}
        onClick={handleSubmit}
        className="min-h-[58px] w-full rounded-2xl bg-[#3B6E6C] px-5 text-base font-semibold text-white shadow-xs transition active:scale-[0.99] hover:bg-[#315C5A] disabled:opacity-60"
      >
        {busyLabel ?? t.maid.submitReport}
      </button>
    </div>
  );
}
