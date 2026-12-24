import Link from 'next/link';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';

export default async function AdminDashboardPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    getServerI18n(),
  ]);

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const dateLocale = locale === 'th' ? 'th-TH' : 'en-US';
  const monthLabel = now.toLocaleString(dateLocale, { month: 'long', year: 'numeric' });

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

  const orgName = orgResult.isOk() ? orgResult.value.name : t.common.appName;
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
            {t.dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-[#646B73]">
            {t.dashboard.subtitlePrefix} {monthLabel} {t.dashboard.subtitleSuffix}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/finance"
            className="rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
          >
            {t.dashboard.recordTransaction}
          </Link>
          <Link
            href="/admin/tickets"
            className="rounded-lg border border-[#E6E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE]"
          >
            {t.dashboard.viewTickets}
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">
            {t.dashboard.incomeSuffix} ({monthLabel})
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#2D5A52]">
            {formatThb(summary.totalIncomeSatang)}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            {t.dashboard.netLabel} {formatThb(summary.netBalanceSatang)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">
            {t.dashboard.expenseSuffix} ({monthLabel})
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#8F3B3B]">
            {formatThb(summary.totalExpenseSatang)}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            {t.dashboard.acrossBranches} {summary.branches.length}{' '}
            {summary.branches.length === 1
              ? t.dashboard.activeBranch
              : t.dashboard.activeBranches}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">{t.dashboard.openTickets}</p>
          <p className="mt-2 text-2xl font-semibold text-[#2D3136]">
            {openTickets.length}
          </p>
          <p className="mt-1 text-xs text-[#646B73]">
            {inProgressTickets.length} {t.dashboard.inProgress}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">{t.dashboard.expiringDocs}</p>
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
            {t.dashboard.openDocVault}
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Maid Check-in Status per Branch */}
        <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#2D3136]">
              {t.dashboard.todayCheckInTitle}
            </h2>
            <Link
              href="/admin/branches"
              className="text-xs font-medium text-[#3B6E6C] hover:underline"
            >
              {t.nav.branches}
            </Link>
          </div>

          {branches.length === 0 ? (
            <p className="mt-4 text-sm text-[#646B73]">{t.dashboard.noBranches}</p>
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
                          ? `${log.staffName} • ${t.dashboard.inAt} ${new Date(
                              log.checkInAt
                            ).toLocaleTimeString(dateLocale, {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : t.dashboard.noCheckInToday}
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
                      {!log
                        ? t.dashboard.statusPending
                        : log.checkOutAt
                          ? t.dashboard.statusCompleted
                          : t.dashboard.statusOnShift}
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
              {t.dashboard.expiringDocsTitle}
            </h2>
            <Link
              href="/admin/documents"
              className="text-xs font-medium text-[#3B6E6C] hover:underline"
            >
              {t.common.manage}
            </Link>
          </div>

          {expiringDocs.length === 0 ? (
            <p className="mt-4 text-sm text-[#646B73]">{t.dashboard.allDocsUpToDate}</p>
          ) : (
            <div className="mt-4 divide-y divide-[#EFEFEA]">
              {expiringDocs.map((doc) => {
                const isExpired =
                  doc.expiresAt !== null && doc.expiresAt.getTime() < now.getTime();
                const docTypeLabel =
                  t.docs.types[doc.docType as keyof typeof t.docs.types] ??
                  doc.docType.replace('_', ' ');
                return (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#2D3136]">{doc.title}</p>
                      <p className="text-xs text-[#646B73]">
                        {doc.branchName} • {docTypeLabel}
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
                        ? `${isExpired ? t.dashboard.expired : t.dashboard.expiresOn} ${doc.expiresAt.toISOString().slice(0, 10)}`
                        : t.dashboard.expiresOn}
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
