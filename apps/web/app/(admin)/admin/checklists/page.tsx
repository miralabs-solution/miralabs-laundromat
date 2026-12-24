import { Camera, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import {
  deleteChecklistTemplateAction,
  toggleChecklistTemplateAction,
} from '../actions';
import { CreateChecklistForm } from './checklist-forms';

export default async function ChecklistsPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    getServerI18n(),
  ]);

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
        <p className="text-caption font-semibold text-primary-strong">{t.nav.checklists}</p>
        <h1 className="mt-1 text-title text-foreground">{t.checklists.title}</h1>
        <p className="mt-1 text-supporting text-muted-foreground">
          {t.checklists.subtitle}
        </p>
      </div>

      <CreateChecklistForm branches={branches} />

      <Card>
        <h2 className="text-section text-foreground">{t.checklists.title}</h2>
        {templates.length === 0 ? (
          <p className="mt-3 text-supporting text-muted-foreground">
            {t.checklists.noItems}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-caption tabular-nums text-muted-foreground">
                      #{tpl.sortOrder}
                    </span>
                    <p
                      className={`text-body font-semibold ${
                        tpl.isActive
                          ? 'text-foreground'
                          : 'text-muted-foreground line-through'
                      }`}
                    >
                      {tpl.title}
                    </p>
                    {tpl.requiresPhoto && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-caption font-semibold text-warning">
                        <Camera className="size-3.5" strokeWidth={2} aria-hidden />
                        {t.checklists.photoRequiredBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-caption text-muted-foreground">
                    {t.common.branch}:{' '}
                    {tpl.branchId
                      ? branchNameById.get(tpl.branchId) ?? t.common.branch
                      : t.common.allBranches}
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
                    <Button type="submit" variant="outline" size="sm">
                      {tpl.isActive
                        ? locale === 'th'
                          ? 'ปิดใช้งาน'
                          : 'Disable'
                        : locale === 'th'
                          ? 'เปิดใช้งาน'
                          : 'Enable'}
                    </Button>
                  </form>

                  <form action={deleteChecklistTemplateAction}>
                    <input type="hidden" name="templateId" value={tpl.id} />
                    <Button type="submit" variant="ghost" size="sm" className="text-error">
                      <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                      {t.common.delete}
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
