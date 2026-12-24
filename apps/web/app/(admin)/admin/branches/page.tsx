import { redirect } from 'next/navigation';
import { container } from '@/lib/container';
import { resolveAuthenticatedUser } from '@/lib/session';
import {
  BranchCard,
  CreateBranchForm,
  CreateOrganizationForm,
} from './branch-forms';

export default async function BranchesPage() {
  const authUser = await resolveAuthenticatedUser();
  if (!authUser) {
    redirect('/admin/login');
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
  const [orgResult, branchesResult] = await Promise.all([
    container.org.getOrganization(ctx),
    container.org.listBranches(ctx),
  ]);

  const orgName = orgResult.isOk() ? orgResult.value.name : 'Your Organization';
  const branches = branchesResult.isOk() ? branchesResult.value : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {orgName}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
            Branch Management
          </h1>
          <p className="mt-1 text-sm text-[#646B73]">
            Set store GPS coordinates, geofence check-in radius, and print branch QR sheets.
          </p>
        </div>
        <span className="rounded-full border border-[#E6E5E0] bg-white px-3 py-1 text-xs font-medium text-[#646B73]">
          {branches.length} {branches.length === 1 ? 'branch' : 'branches'}
        </span>
      </div>

      <CreateBranchForm />

      <section className="space-y-3">
        {branches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCDCD5] bg-white/70 p-10 text-center">
            <p className="text-sm font-medium text-[#2D3136]">No branches yet</p>
            <p className="mt-1 text-xs text-[#646B73]">
              Add your first laundromat branch above to generate its check-in QR code.
            </p>
          </div>
        ) : (
          branches.map((branch) => <BranchCard key={branch.id} branch={branch} />)
        )}
      </section>
    </div>
  );
}
