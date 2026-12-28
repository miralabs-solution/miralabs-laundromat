'use client';

import { Camera, Loader2, Plus, Trash2 } from 'lucide-react';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { ChecklistTemplate } from '@laundro/mod-ops';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import {
  createChecklistTemplateAction,
  deleteChecklistTemplateAction,
  toggleChecklistTemplateAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

export function CreateChecklistForm({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const { locale, t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createChecklistTemplateAction,
    INITIAL_STATE
  );
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState(defaultBranchId ?? '');
  const [sortOrder, setSortOrder] = useState('0');
  const [requiresPhoto, setRequiresPhoto] = useState(false);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
    if (state.success) {
      setTitle('');
      setSortOrder('0');
      setRequiresPhoto(false);
      toast.success(state.success);
    }
  }, [state]);

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.checklists.addTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.checklists.subtitle}</p>

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label
            htmlFor="tpl-title"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.checklists.itemLabel} *
          </label>
          <Input
            id="tpl-title"
            name="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.checklists.itemPlaceholder}
          />
        </div>

        <div>
          <label
            htmlFor="tpl-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.branch}
          </label>
          <Select
            id="tpl-branch"
            name="branchId"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            <option value="">{t.common.allBranches}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="tpl-order"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {locale === 'th' ? 'ลำดับ' : 'Sort Order'}
          </label>
          <Input
            id="tpl-order"
            name="sortOrder"
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>

        <label
          htmlFor="tpl-photo"
          className="flex min-h-[44px] cursor-pointer items-center gap-3 sm:col-span-2"
        >
          <input
            id="tpl-photo"
            name="requiresPhoto"
            type="checkbox"
            checked={requiresPhoto}
            onChange={(e) => setRequiresPhoto(e.target.checked)}
            className="size-5 rounded border-input accent-primary"
          />
          <span className="text-body text-foreground">{t.checklists.requiresPhoto}</span>
        </label>

        <div className="flex flex-col items-end justify-end gap-2 sm:col-span-2">
          {state.error && <Alert tone="error" className="w-full">{state.error}</Alert>}
          <Button type="submit" disabled={isPending} aria-busy={isPending} className="w-full sm:w-auto">
            {isPending ? (
              <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <Plus className="size-5" strokeWidth={2} aria-hidden />
            )}
            {isPending ? t.common.saving : t.checklists.addButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ChecklistTemplateRow({
  template,
  branchLabel,
}: {
  template: ChecklistTemplate;
  branchLabel: string;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [toggling, startToggleTransition] = useTransition();
  const [deleting, startDeleteTransition] = useTransition();

  const busy = toggling || deleting;

  const handleToggle = () => {
    startToggleTransition(async () => {
      try {
        const res = await toggleChecklistTemplateAction({
          templateId: template.id,
          nextActive: !template.isActive,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            res.success ??
              (!template.isActive
                ? isTh
                  ? 'เปิดใช้งานรายการเช็กลิสต์แล้ว'
                  : 'Checklist item enabled.'
                : isTh
                  ? 'ปิดใช้งานรายการเช็กลิสต์แล้ว'
                  : 'Checklist item disabled.')
          );
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถอัปเดตสถานะได้ กรุณาลองใหม่' : 'Failed to update checklist status.'
        );
      }
    });
  };

  const handleDelete = () => {
    startDeleteTransition(async () => {
      try {
        const res = await deleteChecklistTemplateAction(template.id);
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            res.success ??
              (isTh ? 'ลบรายการเช็กลิสต์เรียบร้อยแล้ว' : 'Checklist item deleted.')
          );
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถลบรายการเช็กลิสต์ได้ กรุณาลองใหม่' : 'Failed to delete checklist item.'
        );
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-caption tabular-nums text-muted-foreground">
            #{template.sortOrder}
          </span>
          <p
            className={`text-body font-semibold ${
              template.isActive
                ? 'text-foreground'
                : 'text-muted-foreground line-through'
            }`}
          >
            {template.title}
          </p>
          {template.requiresPhoto && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-caption font-semibold text-warning">
              <Camera className="size-3.5" strokeWidth={2} aria-hidden />
              {t.checklists.photoRequiredBadge}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-caption text-muted-foreground">
          {t.common.branch}: {branchLabel}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          aria-busy={toggling}
          onClick={handleToggle}
        >
          {toggling && <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />}
          {template.isActive
            ? isTh
              ? 'ปิดใช้งาน'
              : 'Disable'
            : isTh
              ? 'เปิดใช้งาน'
              : 'Enable'}
        </Button>

        <ConfirmDialog
          destructive
          title={
            isTh
              ? 'ยืนยันลบรายการเช็กลิสต์นี้?'
              : 'Delete this checklist item?'
          }
          description={
            isTh
              ? `ต้องการลบ "${template.title}" ออกจากแม่แบบเช็กลิสต์ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
              : `Delete "${template.title}" from checklist templates? This action cannot be undone.`
          }
          confirmLabel={t.common.delete}
          cancelLabel={t.common.cancel}
          onConfirm={handleDelete}
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              aria-busy={deleting}
              className="border-error/30 text-error hover:bg-error-soft hover:text-error"
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <Trash2 className="size-4" strokeWidth={2} aria-hidden />
              )}
              {t.common.delete}
            </Button>
          }
        />
      </div>
    </div>
  );
}
