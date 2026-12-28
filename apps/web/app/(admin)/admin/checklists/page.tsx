import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import {
  AddChecklistItemButton,
  AddFirstChecklistItemButton,
  ChecklistGroupHeading,
  ChecklistTemplateRow,
} from './checklist-forms';

export default async function ChecklistsPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect('/admin/checklists'),
    getServerI18n(),
  ]);
  const isTh = locale === 'th';
  const canManageChecklists = ctx.role === 'owner' || ctx.role === 'manager';

  const [branchesResult, templatesResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.ops.listChecklistTemplates(ctx),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const templates = templatesResult.isOk() ? templatesResult.value : [];
  const groups: Array<{ key: string; label: string; items: typeof templates }> = [];
  const allBranchesItems = templates
    .filter((tpl) => !tpl.branchId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (allBranchesItems.length > 0) {
    groups.push({ key: '__all__', label: t.common.allBranches, items: allBranchesItems });
  }
  for (const branch of branches) {
    const items = templates
      .filter((tpl) => tpl.branchId === branch.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (items.length > 0) {
      groups.push({ key: branch.id, label: branch.name, items });
    }
  }
  // Templates pointing at a branch this account cannot list would otherwise vanish
  // from the groups while still being counted, so they get a group of their own.
  const branchIds = new Set(branches.map((b) => b.id));
  const orphanItems = templates
    .filter((tpl) => tpl.branchId && !branchIds.has(tpl.branchId))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (orphanItems.length > 0) {
    groups.push({ key: '__other__', label: t.common.branch, items: orphanItems });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.checklists}</p>
          <h1 className="mt-1 text-title text-foreground">{t.checklists.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">
            {t.checklists.subtitle}
          </p>
        </div>

        {canManageChecklists && branches.length > 0 && (
          <AddChecklistItemButton branches={branches} />
        )}
      </div>

      {!canManageChecklists ? (
        <Alert
          tone="info"
          title={isTh ? 'โหมดดูข้อมูลอย่างเดียว' : 'Read-only view'}
        >
          {isTh
            ? 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเพิ่ม แก้ไข หรือลบแม่แบบเช็กลิสต์ได้'
            : 'Only owners or managers can add, edit, or delete checklist templates.'}
        </Alert>
      ) : branchesResult.isErr() ? (
        <Alert tone="error">
          {isTh
            ? 'ไม่สามารถโหลดรายการสาขาได้ กรุณาลองใหม่อีกครั้ง'
            : branchesResult.error.message}
        </Alert>
      ) : branches.length === 0 ? (
        <Card className="text-center">
          <p className="text-body font-semibold text-foreground">
            {t.branches.noBranchesYet}
          </p>
          <Link
            href="/admin/branches"
            className={buttonClasses({ variant: 'default', size: 'sm', className: 'mt-4' })}
          >
            {t.branches.title}
          </Link>
        </Card>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-section text-foreground">{t.checklists.listTitle}</h2>
          {templates.length > 0 && (
            <span className="rounded-full bg-muted px-3 py-1 text-caption font-semibold text-muted-foreground">
              {templates.length} {t.checklists.itemCount}
            </span>
          )}
        </div>
        {templatesResult.isErr() ? (
          <Alert tone="error" className="mt-4">
            {isTh
              ? 'ไม่สามารถโหลดแม่แบบเช็กลิสต์ได้ กรุณาลองใหม่อีกครั้ง'
              : templatesResult.error.message}
          </Alert>
        ) : templates.length === 0 ? (
          <div className="mt-3">
            <p className="text-supporting text-muted-foreground">{t.checklists.noItems}</p>
            {canManageChecklists && branches.length > 0 && (
              <AddFirstChecklistItemButton branches={branches} />
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {groups.map((group) => (
              <section key={group.key}>
                <ChecklistGroupHeading label={group.label} count={group.items.length} />
                <div className="divide-y divide-border">
                  {group.items.map((tpl) => (
                    <ChecklistTemplateRow
                      key={tpl.id}
                      template={tpl}
                      canEdit={canManageChecklists}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
