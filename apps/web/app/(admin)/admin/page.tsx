import { Plus, Wrench } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { formatDate, formatMonthYear, formatTime } from '@/lib/format';
import { getServerI18n } from '@/lib/i18n/server';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { getShiftStatusMeta } from '@/lib/status';

export default async function AdminDashboardPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    getServerI18n(),
  ]);

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const monthLabel = formatMonthYear(now, locale);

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

  const orgName = orgResult.isOk() ? orgResult.value.name : 'MiraLabs Laundry';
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
          <p className="text-caption font-semibold text-primary-strong">{orgName}</p>
          <h1 className="mt-1 text-hero text-foreground">{t.dashboard.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">
            {t.dashboard.subtitlePrefix} {monthLabel} {t.dashboard.subtitleSuffix}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/finance"
            className={buttonClasses({ variant: 'default', size: 'sm' })}
          >
            <Plus className="size-4" strokeWidth={2} aria-hidden />
            {t.dashboard.recordTransaction.replace(/^\+\s*/, '')}
          </Link>
          <Link
            href="/admin/tickets"
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <Wrench className="size-4" strokeWidth={2} aria-hidden />
            {t.dashboard.viewTickets}
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.dashboard.incomeSuffix} ({monthLabel})
          </p>
          <p className="mt-2 text-title tabular-nums text-success">
            {formatThb(summary.totalIncomeSatang)}
          </p>
          <p className="mt-1 text-caption tabular-nums text-muted-foreground">
            {t.dashboard.netLabel} {formatThb(summary.netBalanceSatang)}
          </p>
        </Card>

        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.dashboard.expenseSuffix} ({monthLabel})
          </p>
          <p className="mt-2 text-title tabular-nums text-error">
            {formatThb(summary.totalExpenseSatang)}
          </p>
          <p className="mt-1 text-caption tabular-nums text-muted-foreground">
            {t.dashboard.acrossBranches} {summary.branches.length}{' '}
            {summary.branches.length === 1
              ? t.dashboard.activeBranch
              : t.dashboard.activeBranches}
          </p>
        </Card>

        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.dashboard.openTickets}
          </p>
          <p className="mt-2 text-title tabular-nums text-foreground">
            {openTickets.length}
          </p>
          <p className="mt-1 text-caption tabular-nums text-muted-foreground">
            {inProgressTickets.length} {t.dashboard.inProgress}
          </p>
        </Card>

        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.dashboard.expiringDocs}
          </p>
          <p
            className={`mt-2 text-title tabular-nums ${
              expiringDocs.length > 0 ? 'text-warning' : 'text-foreground'
            }`}
          >
            {expiringDocs.length}
          </p>
          <Link
            href="/admin/documents"
            className="mt-1 inline-block text-caption font-semibold text-primary hover:text-primary-strong hover:underline"
          >
            {t.dashboard.openDocVault}
          </Link>
        </Card>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's Maid Check-in Status per Branch */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-section text-foreground">
              {t.dashboard.todayCheckInTitle}
            </h2>
            <Link
              href="/admin/branches"
              className="text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
            >
              {t.nav.branches}
            </Link>
          </div>

          {branches.length === 0 ? (
            <p className="mt-4 text-supporting text-muted-foreground">
              {t.dashboard.noBranches}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {branches.map((branch) => {
                const log = latestAttendanceByBranch.get(branch.id);
                const shiftState = !log
                  ? 'pending'
                  : log.checkOutAt
                    ? 'completed'
                    : 'on_shift';
                return (
                  <div
                    key={branch.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-body font-semibold text-foreground">
                        {branch.name}
                      </p>
                      <p className="text-caption tabular-nums text-muted-foreground">
                        {log
                          ? `${log.staffName} • ${t.dashboard.inAt} ${formatTime(log.checkInAt, locale)}`
                          : t.dashboard.noCheckInToday}
                      </p>
                    </div>

                    <StatusBadge status={getShiftStatusMeta(shiftState, locale)} />
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Expiring Documents Alert List */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-section text-foreground">
              {t.dashboard.expiringDocsTitle}
            </h2>
            <Link
              href="/admin/documents"
              className="text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
            >
              {t.common.manage}
            </Link>
          </div>

          {expiringDocs.length === 0 ? (
            <p className="mt-4 text-supporting text-muted-foreground">
              {t.dashboard.allDocsUpToDate}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border">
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
                      <p className="text-body font-semibold text-foreground">
                        {doc.title}
                      </p>
                      <p className="text-caption text-muted-foreground">
                        {doc.branchName} • {docTypeLabel}
                        {doc.assetCode ? ` • ${doc.assetCode}` : ''}
                      </p>
                    </div>

                    <StatusBadge
                      status={{
                        label: doc.expiresAt
                          ? `${isExpired ? t.dashboard.expired : t.dashboard.expiresOn} ${formatDate(doc.expiresAt, locale)}`
                          : t.dashboard.expiresOn,
                        tone: isExpired ? 'error' : 'warning',
                        icon: isExpired ? 'error' : 'alert',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
