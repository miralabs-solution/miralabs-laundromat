import Link from 'next/link';
import { container } from '@/lib/container';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';

export default async function AdminDashboardPage() {
  const ctx = await requireTenantContextOrRedirect();

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const [
    orgResult,
    branchesResult,
    todayAttendanceResult,
    openTicketsResult,
    inProgressTicketsResult,
    monthlySummaryResult,
    expiringDocsResult,
  ] = await Promise.all([
    container.org.getOrganization(ctx),
    container.org.listBranches(ctx),
    container.ops.listTodayAttendance(ctx),
    container.asset.listTickets(ctx, { status: 'open' }),
    container.asset.listTickets(ctx, { status: 'in_progress' }),
    container.finance.getMonthlySummary(ctx, { year, month }),
    container.docs.listExpiringDocuments(ctx, 30),
  ]);

  const orgName = orgResult.isOk() ? orgResult.value.name : 'Laundromat Ops';
  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const todayAttendance = todayAttendanceResult.isOk() ? todayAttendanceResult.value : [];
  const openTickets = openTicketsResult.isOk() ? openTicketsResult.value : [];
  const inProgressTickets = inProgressTicketsResult.isOk()
    ? inProgressTicketsResult.value
    : [];
  const summary = monthlySummaryResult.isOk()
    ? monthlySummaryResult.value
    : {
        year,
        month,
        totalIncomeSatang: 0,
        totalExpenseSatang: 0,
        netBalanceSatang: 0,
        branches: [],
      };
  const expiringDocs = expiringDocsResult.isOk() ? expiringDocsResult.value : [];

  const latestAttendanceByBranch = new Map(
    todayAttendance.map((att) => [att.branchId, att])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {orgName}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#646B73]">
            Live overview of branch shifts, open issues, {monthLabel} cashflow, and
            expiring documents.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/finance"
            className="rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
          >
            + Record Coin Run / Expense
          </Link>
          <Link
            href="/admin/tickets"
            className="rounded-lg border border-[#E6E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            View Tickets
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">{monthLabel} Income</p>
          <p className="mt-2 text-2xl font-semibold text-[#2D5A52]">
            {formatThb(summary.totalIncomeSatang)}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            Net: {formatThb(summary.netBalanceSatang)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">{monthLabel} Expense</p>
          <p className="mt-2 text-2xl font-semibold text-[#8F3B3B]">
            {formatThb(summary.totalExpenseSatang)}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            Across {summary.branches.length} active branch
            {summary.branches.length === 1 ? '' : 'es'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">Open Tickets</p>
          <p className="mt-2 text-2xl font-semibold text-[#2D3136]">
            {openTickets.length}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            {inProgressTickets.length} in progress
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">Expiring Docs (30d)</p>
          <p
            className={`mt-2 text-2xl font-semibold ${
              expiringDocs.length > 0 ? 'text-[#8C6126]' : 'text-[#2D3136]'
            }`}
          >
            {expiringDocs.length}
          </p>
          <Link
            href="/admin/documents"
            className="mt-1 inline-block text-xs font-medium text-[#3B6E6C] hover:underline"
          >
            Open Document Vault →
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Maid Check-in Status per Branch */}
        <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#2D3136]">
              Today&apos;s Maid Check-In Status
            </h2>
            <Link
              href="/admin/branches"
              className="text-xs font-medium text-[#3B6E6C] hover:underline"
            >
              Branches
            </Link>
          </div>

          {branches.length === 0 ? (
            <p className="mt-4 text-sm text-[#646B73]">
              No branches configured yet. Add a branch to start tracking shifts.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EFEFEA]">
              {branches.map((branch) => {
                const log = latestAttendanceByBranch.get(branch.id);
                return (
                  <div
                    key={branch.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#2D3136]">{branch.name}</p>
                      <p className="text-xs text-[#646B73]">
                        {log
                          ? `${log.staffName} • In at ${new Date(
                              log.checkInAt
                            ).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'No check-in recorded today'}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        !log
                          ? 'bg-[#F0EFEA] text-[#646B73]'
                          : log.checkOutAt
                            ? 'bg-[#E9F3F0] text-[#2D5A52]'
                            : 'bg-[#E8F0F6] text-[#2F5B78]'
                      }`}
                    >
                      {!log ? 'Pending' : log.checkOutAt ? 'Completed' : 'On Shift'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Expiring Documents Alert List */}
        <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#2D3136]">
              Expiring Documents (Next 30 Days)
            </h2>
            <Link
              href="/admin/documents"
              className="text-xs font-medium text-[#3B6E6C] hover:underline"
            >
              Manage
            </Link>
          </div>

          {expiringDocs.length === 0 ? (
            <p className="mt-4 text-sm text-[#646B73]">
              All leases, warranties, and bills are up to date.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EFEFEA]">
              {expiringDocs.map((doc) => {
                const isExpired =
                  doc.expiresAt !== null && doc.expiresAt.getTime() < now.getTime();
                return (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#2D3136]">{doc.title}</p>
                      <p className="text-xs text-[#646B73]">
                        {doc.branchName} • {doc.docType.replace('_', ' ')}
                        {doc.assetCode ? ` • ${doc.assetCode}` : ''}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        isExpired
                          ? 'bg-[#F9E1E1] text-[#8F2B2B]'
                          : 'bg-[#FBF3E4] text-[#8C6126]'
                      }`}
                    >
                      {doc.expiresAt
                        ? `${isExpired ? 'Expired' : 'Due'} ${doc.expiresAt.toISOString().slice(0, 10)}`
                        : 'Expiring'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
