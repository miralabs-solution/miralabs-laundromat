'use client';

import { useActionState } from 'react';
import type { Branch } from '@laundro/mod-org';
import { createChecklistTemplateAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};

export function CreateChecklistForm({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const [state, dispatch, isPending] = useActionState(
    createChecklistTemplateAction,
    INITIAL_STATE
  );

  return (
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">Add Checklist Item</h2>
      <p className="mt-0.5 text-xs text-[#646B73]">
        Configure tasks maids complete during each shift. Leave branch as &quot;All
        Branches&quot; for organization-wide items.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2.5 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="mt-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-2.5 text-sm text-[#2D5A52]">
          {state.success}
        </div>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="tpl-title" className="block text-xs font-medium text-[#646B73]">
            Task Title *
          </label>
          <input
            id="tpl-title"
            name="title"
            type="text"
            required
            placeholder="Wipe washer rubber gaskets & clean dryer lint traps"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="tpl-branch" className="block text-xs font-medium text-[#646B73]">
            Branch Scope
          </label>
          <select
            id="tpl-branch"
            name="branchId"
            defaultValue={defaultBranchId ?? ''}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="">All Branches (Org-wide)</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tpl-order" className="block text-xs font-medium text-[#646B73]">
            Sort Order
          </label>
          <input
            id="tpl-order"
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={0}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 sm:col-span-2">
          <input
            id="tpl-photo"
            name="requiresPhoto"
            type="checkbox"
            className="h-4 w-4 rounded border-[#DCDCD5] accent-[#3B6E6C]"
          />
          <label htmlFor="tpl-photo" className="text-sm text-[#2D3136]">
            Require photo proof when checked
          </label>
        </div>

        <div className="flex items-end justify-end sm:col-span-2">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-[#3B6E6C] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {isPending ? 'Adding...' : 'Add Checklist Item'}
          </button>
        </div>
      </form>
    </section>
  );
}
