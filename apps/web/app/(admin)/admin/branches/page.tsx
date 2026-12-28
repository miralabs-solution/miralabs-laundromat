import { redirect } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { buildAdminLoginRedirectUrl } from '@/lib/admin-redirect';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';
import {
  AddBranchButton,
  AddFirstBranchButton,
  BranchCard,
  CreateOrganizationForm,
} from './branch-forms';

export default async function BranchesPage() {
  const [authUser, { locale, t }] = await Promise.all([
    resolveAuthenticatedUser(),
    getServerI18n(),
  ]);
  const isTh = locale === 'th';

  if (!authUser) {
    redirect(buildAdminLoginRedirectUrl('/admin/branches'));
  }
  if (authUser.tenant?.role === 'maid') {
    redirect('/maid');
  }

  if (!authUser.tenant) {
    return (
      <div className="py-4">
        <CreateOrganizationForm
          defaultDisplayName={authUser.displayName}
          defaultPhone={authUser.phone}
        />
      </div>
    );
  }

  const ctx = authUser.tenant;
  const canManageBranches = ctx.role === 'owner' || ctx.role === 'manager';
  const [orgResult, branchesResult] = await Promise.all([
    container.org.getOrganization(ctx),
    container.org.listBranches(ctx),
  ]);

  const orgName = orgResult.isOk() ? orgResult.value.name : 'MiraLabs Laundry';
  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const branchPhotoUrls = new Map(
    await Promise.all(
      branches
        .filter((branch) => Boolean(branch.photoKey))
        .map(
          async (branch) =>
            [
              branch.id,
              await container
                .scopedStorage(ctx.orgId)
                .getSignedUrl('shop-media', branch.photoKey as string, 3600)
                .catch(() => null),
            ] as const
        )
    )
  );
  const branchCountLabel =
    branches.length === 1 ? t.common.branchSingular : t.common.branchPlural;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{orgName}</p>
          <h1 className="mt-1 text-title text-foreground">{t.branches.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">
            {t.branches.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {branchesResult.isOk() && (
            <span className="rounded-full border border-border bg-paper px-3 py-1 text-caption font-semibold tabular-nums text-muted-foreground">
              {branches.length} {branchCountLabel}
            </span>
          )}
          {canManageBranches && <AddBranchButton />}
        </div>
      </div>

      {branchesResult.isErr() && (
        <Alert tone="error">
          {isTh
            ? 'ไม่สามารถโหลดรายการสาขาได้ กรุณาลองใหม่อีกครั้ง'
            : branchesResult.error.message}
        </Alert>
      )}

      {!canManageBranches && (
        <Alert
          tone="info"
          title={isTh ? 'โหมดดูข้อมูลอย่างเดียว' : 'Read-only view'}
        >
          {isTh
            ? 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเพิ่มหรือแก้ไขข้อมูลสาขาได้'
            : 'Only owners or managers can add or edit branch settings.'}
        </Alert>
      )}

      {branchesResult.isOk() && (
        <section className="space-y-4">
          {branches.length === 0 ? (
            <Card className="border-dashed text-center">
              <p className="text-body font-semibold text-foreground">
                {t.branches.noBranchesYet}
              </p>
              {canManageBranches && (
                <div className="mt-4 flex justify-center">
                  <AddFirstBranchButton />
                </div>
              )}
            </Card>
          ) : (
            branches.map((branch) => (
              <BranchCard
                key={branch.id}
                branch={branch}
                photoUrl={branchPhotoUrls.get(branch.id) ?? null}
                canEdit={canManageBranches}
              />
            ))
          )}
        </section>
      )}
    </div>
  );
}
