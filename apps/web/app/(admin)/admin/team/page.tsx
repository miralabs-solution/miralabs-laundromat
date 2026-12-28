import Link from 'next/link';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { GenerateInviteForm, MemberBranchAssigner } from './team-forms';

export default async function TeamPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    getServerI18n(),
  ]);

  const [branchesResult, membersResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.org.listTeamMembers(ctx),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const members = membersResult.isOk() ? membersResult.value : [];
  const simpleBranches = branches.map((b) => ({ id: b.id, name: b.name }));

  const roleLabels: Record<string, string> = {
    owner: t.common.owner,
    manager: t.common.manager,
    maid: t.common.maid,
    technician: t.common.technician,
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-caption font-semibold text-primary-strong">{t.nav.team}</p>
        <h1 className="mt-1 text-title text-foreground">{t.team.title}</h1>
        <p className="mt-1 text-supporting text-muted-foreground">{t.team.subtitle}</p>
      </div>

      {branches.length === 0 ? (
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
        <GenerateInviteForm branches={branches} />
      )}

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-section text-foreground">{t.team.membersTitle}</h2>
          <p className="text-caption text-muted-foreground">
            {locale === 'th'
              ? 'แตะชื่อสาขาเพื่อเพิ่มหรือถอดสาขาที่พนักงานดูแลได้หลายสาขา'
              : 'Tap branches to assign or unassign staff across multiple branches.'}
          </p>
        </div>
        {members.length === 0 ? (
          <p className="mt-3 text-supporting text-muted-foreground">{t.team.noMembers}</p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {members.map((member) => (
              <div
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-body font-semibold text-foreground">
                      {member.displayName}
                    </p>
                    <span className="rounded-full bg-neutral-soft px-2.5 py-0.5 text-caption font-semibold text-neutral">
                      {roleLabels[member.role] ?? member.role}
                    </span>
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
                  <MemberBranchAssigner
                    userId={member.userId}
                    assignedBranchIds={member.branchIds}
                    branches={simpleBranches}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
