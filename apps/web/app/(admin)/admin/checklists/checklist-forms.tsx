'use client';

import { Loader2, Plus } from 'lucide-react';
import { useActionState } from 'react';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import { createChecklistTemplateAction, type ActionState } from '../actions';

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

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.checklists.addTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.checklists.subtitle}</p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}
      {state.success && (
        <Alert tone="success" className="mt-4">
          {state.success}
        </Alert>
      )}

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
          <Select id="tpl-branch" name="branchId" defaultValue={defaultBranchId ?? ''}>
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
          <Input id="tpl-order" name="sortOrder" type="number" min={0} defaultValue={0} />
        </div>

        <label
          htmlFor="tpl-photo"
          className="flex min-h-[44px] cursor-pointer items-center gap-3 sm:col-span-2"
        >
          <input
            id="tpl-photo"
            name="requiresPhoto"
            type="checkbox"
            className="size-5 rounded border-input accent-primary"
          />
          <span className="text-body text-foreground">{t.checklists.requiresPhoto}</span>
        </label>

        <div className="flex items-end justify-end sm:col-span-2">
          <Button type="submit" aria-busy={isPending}>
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
