'use client';

import { Camera, ListChecks, Loader2, Plus, Trash2 } from 'lucide-react';
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { ChecklistTemplate } from '@laundro/mod-ops';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/client';
import {
  createChecklistTemplateAction,
  deleteChecklistTemplateAction,
  toggleChecklistTemplateAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};
/** Radix Select forbids an empty item value, so "all branches" needs a sentinel. */
const ALL_BRANCHES_VALUE = '__all__';

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-supporting font-semibold text-foreground"
    >
      {children}
    </label>
  );
}

function ChecklistFormDialog({
  branches,
  defaultBranchId,
  trigger,
}: {
  branches: Branch[];
  defaultBranchId?: string;
  trigger: React.ReactNode;
}) {
  const { t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createChecklistTemplateAction,
    INITIAL_STATE
  );

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState(defaultBranchId ?? '');
  const [sortOrder, setSortOrder] = useState('0');
  const [requiresPhoto, setRequiresPhoto] = useState(false);
  const handledStateRef = useRef<ActionState | null>(null);

  const resetForm = useCallback(() => {
    setTitle('');
    setBranchId(defaultBranchId ?? '');
    setSortOrder('0');
    setRequiresPhoto(false);
  }, [defaultBranchId]);

  useEffect(() => {
    if (handledStateRef.current === state) return;
    handledStateRef.current = state;

    if (state.error) toast.error(state.error);
    if (!state.success) return;

    toast.success(state.success);
    resetForm();
    setOpen(false);
  }, [state, resetForm]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isPending) return;
    if (!nextOpen) resetForm();
    setOpen(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t.common.cancel}>
        <DialogHeader>
          <DialogTitle>{t.checklists.addTitle}</DialogTitle>
          <DialogDescription>{t.checklists.addDialogDesc}</DialogDescription>
        </DialogHeader>

        <form action={dispatch} className="contents">
          <DialogBody className="space-y-4">
            <div>
              <FieldLabel htmlFor="tpl-title">{t.checklists.itemLabel} *</FieldLabel>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="tpl-branch">{t.common.branch}</FieldLabel>
                <input type="hidden" name="branchId" value={branchId} />
                <Select
                  value={branchId || ALL_BRANCHES_VALUE}
                  onValueChange={(value) =>
                    setBranchId(value === ALL_BRANCHES_VALUE ? '' : value)
                  }
                >
                  <SelectTrigger id="tpl-branch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_BRANCHES_VALUE}>{t.common.allBranches}</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <FieldLabel htmlFor="tpl-order">{t.checklists.sortOrder}</FieldLabel>
                <Input
                  id="tpl-order"
                  name="sortOrder"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
            </div>

            <label
              htmlFor="tpl-photo"
              className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md border border-border px-3"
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

            {state.error && <Alert tone="error">{state.error}</Alert>}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending} aria-busy={isPending}>
              {isPending ? (
                <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <Plus className="size-5" strokeWidth={2} aria-hidden />
              )}
              {isPending ? t.common.saving : t.checklists.addButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddChecklistItemButton({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const { t } = useI18n();
  return (
    <ChecklistFormDialog
      branches={branches}
      defaultBranchId={defaultBranchId}
      trigger={
        <Button>
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.checklists.addButton}
        </Button>
      }
    />
  );
}

export function AddFirstChecklistItemButton({ branches }: { branches: Branch[] }) {
  const { t } = useI18n();
  return (
    <ChecklistFormDialog
      branches={branches}
      trigger={
        <Button variant="outline" size="sm" className="mt-3">
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.checklists.addFirstItem}
        </Button>
      }
    />
  );
}

export function ChecklistGroupHeading({
  label,
  count,
}: {
  label: string;
  count: number;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
      <h3 className="flex items-center gap-2 text-caption font-semibold tracking-wide text-primary-strong uppercase">
        <ListChecks className="size-4" strokeWidth={2} aria-hidden />
        {label}
      </h3>
      <span className="text-caption text-muted-foreground">
        {count} {t.checklists.itemCount}
      </span>
    </div>
  );
}

export function ChecklistTemplateRow({
  template,
  canEdit = true,
}: {
  template: ChecklistTemplate;
  canEdit?: boolean;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [toggling, startToggleTransition] = useTransition();
  const [deleting, setDeleting] = useState(false);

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

  const handleDelete = async () => {
    setDeleting(true);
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
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 py-3.5 ${
        template.isActive ? '' : 'opacity-70'
      }`}
    >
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
        {!template.isActive && (
          <p className="mt-0.5 text-caption font-semibold text-muted-foreground">
            {t.checklists.inactiveLabel}
          </p>
        )}
      </div>

      {canEdit && (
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
            {template.isActive ? t.checklists.disable : t.checklists.enable}
          </Button>

          <ConfirmDialog
            destructive
            title={t.checklists.deleteConfirmTitle}
            description={
              isTh
                ? `ต้องการลบ "${template.title}" ออกจากแม่แบบเช็กลิสต์ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
                : `Delete "${template.title}" from checklist templates? This action cannot be undone.`
            }
            confirmLabel={t.common.delete}
            cancelLabel={t.common.cancel}
            pending={deleting}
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
      )}
    </div>
  );
}
