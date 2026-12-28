import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { ChecklistTemplateRow, CreateChecklistForm } from './checklist-forms';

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
      ) : (
        <CreateChecklistForm branches={branches} />
      )}

      <Card>
        <h2 className="text-section text-foreground">{t.checklists.listTitle}</h2>
        {templatesResult.isErr() ? (
          <Alert tone="error" className="mt-4">
            {isTh
              ? 'ไม่สามารถโหลดแม่แบบเช็กลิสต์ได้ กรุณาลองใหม่อีกครั้ง'
              : templatesResult.error.message}
          </Alert>
        ) : templates.length === 0 ? (
          <p className="mt-3 text-supporting text-muted-foreground">
            {t.checklists.noItems}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {templates.map((tpl) => (
              <ChecklistTemplateRow
                key={tpl.id}
                template={tpl}
                branchLabel={
                  tpl.branchId
                    ? branchNameById.get(tpl.branchId) ?? t.common.branch
                    : t.common.allBranches
                }
                canEdit={canManageChecklists}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
