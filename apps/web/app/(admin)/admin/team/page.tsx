import Link from 'next/link';
import { container } from '@/lib/container';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { GenerateInviteForm } from './team-forms';

export default async function TeamPage() {
  const ctx = await requireTenantContextOrRedirect();

  const [branchesResult, membersResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.org.listTeamMembers(ctx),
  ]);

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const members = membersResult.isOk() ? membersResult.value : [];
  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          Team &amp; Onboarding
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          Staff &amp; Maid Invites
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          Invite branch maids via shareable link and review organization memberships.
        </p>
      </div>

      {branches.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#2D3136]">Create a branch first</p>
          <p className="mt-1 text-xs text-[#646B73]">
            Add at least one branch before generating maid invite links.
          </p>
          <Link
            href="/admin/branches"
            className="mt-4 inline-block rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white hover:bg-[#315C5A]"
          >
            Go to Branches
          </Link>
        </div>
      ) : (
        <GenerateInviteForm branches={branches} />
      )}

      <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#2D3136]">Organization Members</h2>
        {members.length === 0 ? (
          <p className="mt-3 text-sm text-[#646B73]">No staff members registered yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEFEA]">
            {members.map((member) => (
              <div
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[#2D3136]">
                      {member.displayName}
                    </p>
                    <span className="rounded-full bg-[#F2F2EE] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#2D3136]">
                      {member.role}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#646B73]">
                    {member.phone}
                    {member.email ? ` • ${member.email}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {member.branchIds.length === 0 ? (
                    <span className="text-xs text-[#646B73]">All / Unassigned</span>
                  ) : (
                    member.branchIds.map((bid) => (
                      <span
                        key={bid}
                        className="rounded-md bg-[#E9F3F0] px-2.5 py-0.5 text-xs font-medium text-[#2D5A52]"
                      >
                        {branchNameById.get(bid) ?? 'Branch'}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
