import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import {
  GenerateInviteButton,
  InviteFirstStaffButton,
  MemberBranchAssigner,
  StaffAccountControls,
} from './team-forms';

export default async function TeamPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect('/admin/team'),
    getServerI18n(),
  ]);
  const isTh = locale === 'th';

  const [branchesResult, membersResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.org.listTeamMembers(ctx),
  ]);

  const forbidden =
    membersResult.isErr() && membersResult.error.code === 'FORBIDDEN';

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const members = membersResult.isOk() ? membersResult.value : [];
  const simpleBranches = branches.map((b) => ({ id: b.id, name: b.name }));

  const roleLabels: Record<string, string> = {
    owner: t.common.owner,
    manager: t.common.manager,
    maid: t.common.maid,
    technician: t.common.technician,
  };

  const ROLE_ORDER = ['owner', 'manager', 'technician', 'maid'] as const;
  const roleGroups: Array<{ key: string; label: string; items: typeof members }> = [];
  for (const role of ROLE_ORDER) {
    const items = members
      .filter((m) => m.role === role)
      .sort((a, b) => Number(b.isActive) - Number(a.isActive));
    if (items.length > 0) {
      roleGroups.push({ key: role, label: roleLabels[role] ?? role, items });
    }
  }
  // A role outside the known four would otherwise be counted but never rendered.
  const knownRoles = new Set<string>(ROLE_ORDER);
  const otherMembers = members.filter((m) => !knownRoles.has(m.role));
  if (otherMembers.length > 0) {
    roleGroups.push({ key: '__other__', label: t.nav.team, items: otherMembers });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.team}</p>
          <h1 className="mt-1 text-title text-foreground">{t.team.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">{t.team.subtitle}</p>
        </div>

        {!forbidden && branches.length > 0 && <GenerateInviteButton branches={branches} />}
      </div>

      {forbidden ? (
        <Alert
          tone="warning"
          title={isTh ? 'ไม่มีสิทธิ์เข้าถึงการจัดการทีมงาน' : 'Permission required'}
        >
          {isTh
            ? 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถเชิญพนักงานและจัดการสิทธิ์สาขาได้'
            : 'Only owners and managers can invite staff and manage branch assignments.'}
        </Alert>
      ) : (
        <>
          {branchesResult.isErr() ? (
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
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-section text-foreground">{t.team.membersTitle}</h2>
                {members.length > 0 && (
                  <span className="rounded-full bg-muted px-3 py-1 text-caption font-semibold text-muted-foreground">
                    {members.length} {t.team.memberCount}
                  </span>
                )}
              </div>
              <p className="text-caption text-muted-foreground">
                {t.team.tapBranchesHint}
              </p>
            </div>

            {membersResult.isErr() ? (
              <Alert tone="error" className="mt-4">
                {isTh
                  ? 'ไม่สามารถโหลดรายชื่อสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง'
                  : membersResult.error.message}
              </Alert>
            ) : members.length === 0 ? (
              <div className="mt-3">
                <p className="text-supporting text-muted-foreground">{t.team.noMembers}</p>
                {branches.length > 0 && <InviteFirstStaffButton branches={branches} />}
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {roleGroups.map((group) => (
                  <section key={group.key}>
                    <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
                      <h3 className="text-caption font-semibold tracking-wide text-primary-strong uppercase">
                        {group.label}
                      </h3>
                      <span className="text-caption text-muted-foreground">
                        {group.items.length} {t.team.memberCount}
                      </span>
                    </div>
                    <div className="divide-y divide-border">
                {group.items.map((member) => (
                  <div
                    key={member.userId}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-body font-semibold text-foreground">
                          {member.displayName}
                        </p>
                        <span className="rounded-full bg-neutral-soft px-2.5 py-0.5 text-caption font-semibold text-neutral">
                          {roleLabels[member.role] ?? member.role}
                        </span>
                        {!member.isActive && (
                          <StatusBadge
                            status={{
                              label: t.team.deactivatedBadge,
                              tone: 'error',
                              icon: 'archive',
                            }}
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-caption text-muted-foreground">
                        {member.phone}
                        {member.email ? ` • ${member.email}` : ''}
                      </p>
                    </div>

                    {member.role === 'owner' ? (
                      <span className="text-caption text-muted-foreground">
                        {t.common.allBranches}
                      </span>
                    ) : (
                      (() => {
                        const canManageMember =
                          ctx.role === 'owner' ||
                          (ctx.role === 'manager' &&
                            (member.role === 'maid' || member.role === 'technician'));
                        const canResetPin =
                          member.role === 'maid' &&
                          (ctx.role === 'owner' || ctx.role === 'manager');
                        const canToggleActive =
                          canManageMember && member.userId !== ctx.userId;

                        return (
                          <div className="flex flex-col items-start gap-2.5 sm:items-end">
                            {canManageMember ? (
                              <MemberBranchAssigner
                                userId={member.userId}
                                memberName={member.displayName}
                                assignedBranchIds={member.branchIds}
                                branches={simpleBranches}
                              />
                            ) : (
                              <span className="text-caption text-muted-foreground">
                                {member.branchIds.length === 0
                                  ? t.common.allBranches
                                  : simpleBranches
                                      .filter((b) => member.branchIds.includes(b.id))
                                      .map((b) => b.name)
                                      .join(', ') || t.common.allBranches}
                              </span>
                            )}
                            {(canResetPin || canToggleActive) && (
                              <StaffAccountControls
                                userId={member.userId}
                                memberName={member.displayName}
                                isActive={member.isActive}
                                canResetPin={canResetPin}
                                canToggleActive={canToggleActive}
                              />
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
