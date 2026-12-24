import { container } from '@/lib/container';
import { requireTenantContextOrRedirect } from '@/lib/session';
import {
  deleteChecklistTemplateAction,
  toggleChecklistTemplateAction,
} from '../actions';
import { CreateChecklistForm } from './checklist-forms';

export default async function ChecklistsPage() {
  const ctx = await requireTenantContextOrRedirect();

  const [branchesResult, templatesResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.ops.listChecklistTemplates(ctx),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const templates = templatesResult.isOk() ? templatesResult.value : [];
  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          Daily Operations
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          Shift Checklist Templates
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          Define the tasks maids see in their PWA shift checklist and which items require
          photo verification.
        </p>
      </div>

      <CreateChecklistForm branches={branches} />

      <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#2D3136]">Configured Items</h2>
        {templates.length === 0 ? (
          <p className="mt-3 text-sm text-[#646B73]">
            No checklist templates yet. Add your first task above.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEFEA]">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#F2F2EE] px-2 py-0.5 font-mono text-xs text-[#646B73]">
                      #{tpl.sortOrder}
                    </span>
                    <p
                      className={`text-sm font-medium ${
                        tpl.isActive ? 'text-[#2D3136]' : 'text-[#8C929A] line-through'
                      }`}
                    >
                      {tpl.title}
                    </p>
                    {tpl.requiresPhoto && (
                      <span className="rounded-full bg-[#FBF3E4] px-2.5 py-0.5 text-[11px] font-medium text-[#8C6126]">
                        Photo Required
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#646B73]">
                    Scope:{' '}
                    {tpl.branchId ? branchNameById.get(tpl.branchId) ?? 'Branch' : 'All Branches'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <form action={toggleChecklistTemplateAction}>
                    <input type="hidden" name="templateId" value={tpl.id} />
                    <input
                      type="hidden"
                      name="nextActive"
                      value={tpl.isActive ? 'false' : 'true'}
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#2D3136] hover:bg-[#F2F2EE]"
                    >
                      {tpl.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </form>

                  <form action={deleteChecklistTemplateAction}>
                    <input type="hidden" name="templateId" value={tpl.id} />
                    <button
                      type="submit"
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9B4A4A] hover:bg-[#FDF6F6]"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
