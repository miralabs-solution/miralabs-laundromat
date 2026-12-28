import { ArrowRight, Plus, TrendingDown, TrendingUp, Wrench } from 'lucide-react';
import Link from 'next/link';
import type { TicketSeverity } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { pickLatestAttendanceByBranch } from '@/lib/admin-dashboard';
import { container } from '@/lib/container';
import {
  formatDate,
  formatTime,
  formatYearMonth,
  getBangkokYearMonth,
} from '@/lib/format';
import { getServerI18n } from '@/lib/i18n/server';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { getTicketSeverityMeta, getShiftStatusMeta } from '@/lib/status';
import { ShiftDetailsButton } from './shift-details-dialog';

/** Highest first, matching the ticket list's own ordering. */
const SEVERITY_RANK: Record<TicketSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const URGENT_SEVERITIES = new Set<TicketSeverity>(['critical', 'high']);
const URGENT_LIMIT = 5;
const EXPIRING_LIMIT = 5;

/** Null when there is no prior figure to compare against. */
function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function DeltaLine({
  current,
  previous,
  goodWhenUp,
  vsLabel,
  noPrevLabel,
}: {
  current: number;
  previous: number | null;
  goodWhenUp: boolean;
  vsLabel: string;
  noPrevLabel: string;
}) {
  if (previous === null) {
    return <p className="mt-1 text-caption text-muted-foreground">{noPrevLabel}</p>;
  }

  const pct = pctChange(current, previous);
  if (pct === null) {
    return <p className="mt-1 text-caption text-muted-foreground">{noPrevLabel}</p>;
  }

  const isUp = pct > 0;
  const isFlat = Math.abs(pct) < 0.05;
  const Icon = isUp ? TrendingUp : TrendingDown;
  const tone = isFlat
    ? 'text-muted-foreground'
    : isUp === goodWhenUp
      ? 'text-success'
      : 'text-error';

  return (
    <p className={`mt-1 inline-flex items-center gap-1 text-caption tabular-nums ${tone}`}>
      {!isFlat && <Icon className="size-3.5" strokeWidth={2} aria-hidden />}
      {isFlat ? '±0%' : `${isUp ? '+' : ''}${pct.toFixed(1)}%`}
      <span className="text-muted-foreground">{vsLabel}</span>
    </p>
  );
}

function StatTile({
  label,
  href,
  children,
}: {
  label: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block rounded-lg border border-border bg-paper p-4 transition-colors duration-150 hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6"
    >
      <p className="text-caption font-semibold text-muted-foreground">{label}</p>
      {children}
    </Link>
  );
}

export default async function AdminDashboardPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect('/admin'),
    getServerI18n(),
  ]);
  const isTh = locale === 'th';

  const now = new Date();
  const { year, month } = getBangkokYearMonth(now);
  const monthLabel = formatYearMonth(year, month, locale);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const [
    orgResult,
    branchesResult,
    todayAttendanceResult,
    openTicketsResult,
    inProgressTicketsResult,
    monthlySummaryResult,
    prevMonthlySummaryResult,
    expiringDocsResult,
  ] = await Promise.all([
    container.org.getOrganization(ctx),
    container.org.listBranches(ctx),
    container.ops.listTodayAttendance(ctx),
    container.asset.listTickets(ctx, { status: 'open' }),
    container.asset.listTickets(ctx, { status: 'in_progress' }),
    container.finance.getMonthlySummary(ctx, { year, month }),
    container.finance.getMonthlySummary(ctx, { year: prevYear, month: prevMonth }),
    container.docs.listExpiringDocuments(ctx, 30),
  ]);

  const loadErrors: string[] = [];
  const financeForbidden =
    monthlySummaryResult.isErr() && monthlySummaryResult.error.code === 'FORBIDDEN';
  const docsForbidden =
    expiringDocsResult.isErr() && expiringDocsResult.error.code === 'FORBIDDEN';

  if (branchesResult.isErr()) loadErrors.push(branchesResult.error.message);
  if (todayAttendanceResult.isErr()) loadErrors.push(todayAttendanceResult.error.message);
  if (openTicketsResult.isErr()) loadErrors.push(openTicketsResult.error.message);
  if (inProgressTicketsResult.isErr()) loadErrors.push(inProgressTicketsResult.error.message);
  if (monthlySummaryResult.isErr() && !financeForbidden) {
    loadErrors.push(monthlySummaryResult.error.message);
  }
  if (expiringDocsResult.isErr() && !docsForbidden) {
    loadErrors.push(expiringDocsResult.error.message);
  }

  const orgName = orgResult.isOk() ? orgResult.value.name : 'MiraLabs Laundry';
  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const todayAttendance = todayAttendanceResult.isOk() ? todayAttendanceResult.value : [];
  const openTickets = openTicketsResult.isOk() ? openTicketsResult.value : [];
  const inProgressTickets = inProgressTicketsResult.isOk()
    ? inProgressTicketsResult.value
    : [];
  const summary = monthlySummaryResult.isOk() ? monthlySummaryResult.value : null;
  // A failed previous month only costs the comparison, never the page.
  const prevSummary = prevMonthlySummaryResult.isOk()
    ? prevMonthlySummaryResult.value
    : null;
  const allExpiringDocs = expiringDocsResult.isOk() ? expiringDocsResult.value : null;

  // listExpiringDocuments has no lower bound, so documents that lapsed long ago
  // arrive here too; they are a separate backlog from "expiring in 30 days".
  const expiredDocs =
    allExpiringDocs?.filter(
      (doc) => doc.expiresAt !== null && doc.expiresAt.getTime() < now.getTime()
    ) ?? [];
  const expiringSoonDocs =
    allExpiringDocs?.filter(
      (doc) => doc.expiresAt !== null && doc.expiresAt.getTime() >= now.getTime()
    ) ?? [];
  const docsToShow = [...expiredDocs, ...expiringSoonDocs];
  const hiddenDocCount = Math.max(0, docsToShow.length - EXPIRING_LIMIT);

  const urgentTickets = [...openTickets, ...inProgressTickets]
    .filter((ticket) => URGENT_SEVERITIES.has(ticket.severity))
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        b.createdAt.getTime() - a.createdAt.getTime()
    );
  const urgentToShow = urgentTickets.slice(0, URGENT_LIMIT);

  const latestAttendanceByBranch = pickLatestAttendanceByBranch(todayAttendance);

  const unavailableLabel = isTh ? 'โหลดข้อมูลไม่สำเร็จ' : 'Unavailable';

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
          {!financeForbidden && (
            <Link
              href="/admin/finance"
              className={buttonClasses({ variant: 'default', size: 'sm' })}
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden />
              {t.dashboard.recordTransaction}
            </Link>
          )}
          <Link
            href="/admin/tickets"
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <Wrench className="size-4" strokeWidth={2} aria-hidden />
            {t.dashboard.viewTickets}
          </Link>
        </div>
      </div>

      {loadErrors.length > 0 && (
        <Alert
          tone="error"
          title={
            isTh
              ? 'ไม่สามารถโหลดข้อมูลบางส่วนของแดชบอร์ดได้'
              : 'Some dashboard data could not be loaded'
          }
        >
          {isTh
            ? 'กรุณารีเฟรชหน้านี้เพื่อลองโหลดข้อมูลใหม่อีกครั้ง'
            : 'Please refresh this page to retry loading the latest figures.'}
        </Alert>
      )}

      {/* KPI row — auto-fits however many tiles this role is allowed to see. */}
      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(13rem,1fr))]">
        {!financeForbidden && (
          <>
            <StatTile label={`${t.dashboard.incomeSuffix} (${monthLabel})`} href="/admin/finance">
              {summary ? (
                <>
                  <p className="mt-2 text-title tabular-nums text-success">
                    {formatThb(summary.totalIncomeSatang)}
                  </p>
                  <DeltaLine
                    current={summary.totalIncomeSatang}
                    previous={prevSummary ? prevSummary.totalIncomeSatang : null}
                    goodWhenUp
                    vsLabel={t.dashboard.vsLastMonth}
                    noPrevLabel={t.dashboard.noPrevMonth}
                  />
                </>
              ) : (
                <p className="mt-2 text-supporting text-error">{unavailableLabel}</p>
              )}
            </StatTile>

            <StatTile
              label={`${t.dashboard.expenseSuffix} (${monthLabel})`}
              href="/admin/finance"
            >
              {summary ? (
                <>
                  <p className="mt-2 text-title tabular-nums text-error">
                    {formatThb(summary.totalExpenseSatang)}
                  </p>
                  <DeltaLine
                    current={summary.totalExpenseSatang}
                    previous={prevSummary ? prevSummary.totalExpenseSatang : null}
                    goodWhenUp={false}
                    vsLabel={t.dashboard.vsLastMonth}
                    noPrevLabel={t.dashboard.noPrevMonth}
                  />
                </>
              ) : (
                <p className="mt-2 text-supporting text-error">{unavailableLabel}</p>
              )}
            </StatTile>

            <StatTile label={`${t.dashboard.netTitle} (${monthLabel})`} href="/admin/finance">
              {summary ? (
                <>
                  <p
                    className={`mt-2 text-title tabular-nums ${
                      summary.netBalanceSatang >= 0 ? 'text-foreground' : 'text-error'
                    }`}
                  >
                    {formatThb(summary.netBalanceSatang)}
                  </p>
                  <DeltaLine
                    current={summary.netBalanceSatang}
                    previous={prevSummary ? prevSummary.netBalanceSatang : null}
                    goodWhenUp
                    vsLabel={t.dashboard.vsLastMonth}
                    noPrevLabel={t.dashboard.noPrevMonth}
                  />
                </>
              ) : (
                <p className="mt-2 text-supporting text-error">{unavailableLabel}</p>
              )}
            </StatTile>
          </>
        )}

        <StatTile label={t.dashboard.openTickets} href="/admin/tickets?status=open">
          {openTicketsResult.isOk() && inProgressTicketsResult.isOk() ? (
            <>
              <p className="mt-2 text-title tabular-nums text-foreground">
                {openTickets.length}
              </p>
              <p className="mt-1 text-caption tabular-nums text-muted-foreground">
                {inProgressTickets.length} {t.dashboard.inProgress}
              </p>
            </>
          ) : (
            <p className="mt-2 text-supporting text-error">{unavailableLabel}</p>
          )}
        </StatTile>

        {!docsForbidden && (
          <StatTile label={t.dashboard.expiringDocs} href="/admin/documents">
            {allExpiringDocs ? (
              <>
                <p
                  className={`mt-2 text-title tabular-nums ${
                    expiringSoonDocs.length > 0 ? 'text-warning' : 'text-foreground'
                  }`}
                >
                  {expiringSoonDocs.length}
                </p>
                <p className="mt-1 text-caption tabular-nums text-muted-foreground">
                  {expiredDocs.length > 0 ? (
                    <span className="text-error">
                      {expiredDocs.length} {t.dashboard.expiredCount}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      {t.dashboard.openDocVault}
                      <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
                    </span>
                  )}
                </p>
              </>
            ) : (
              <p className="mt-2 text-supporting text-error">{unavailableLabel}</p>
            )}
          </StatTile>
        )}
      </section>

      {/* Urgent tickets — hidden entirely when nothing is urgent. */}
      {urgentToShow.length > 0 && (
        <Card className="border-error/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-section text-foreground">{t.dashboard.urgentTitle}</h2>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {t.dashboard.urgentDesc}
              </p>
            </div>
            <Link
              href="/admin/tickets"
              className="inline-flex min-h-[44px] items-center gap-1 px-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
            >
              {t.dashboard.viewAll}
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
            </Link>
          </div>

          <div className="mt-4 divide-y divide-border">
            {urgentToShow.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/admin/tickets?ticketId=${ticket.id}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-muted/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold text-foreground">{ticket.title}</p>
                  <p className="mt-0.5 text-caption text-muted-foreground">
                    {ticket.branchName}
                    {ticket.assetCode ? ` • ${ticket.assetCode}` : ''} •{' '}
                    {formatDate(ticket.createdAt, locale)}
                  </p>
                </div>
                <StatusBadge status={getTicketSeverityMeta(ticket.severity, locale)} />
              </Link>
            ))}
          </div>

          {urgentTickets.length > URGENT_LIMIT && (
            <p className="mt-3 text-caption text-muted-foreground">
              {t.dashboard.andMore} {urgentTickets.length - URGENT_LIMIT} {t.dashboard.items}
            </p>
          )}
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's attendant check-in status per branch */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-section text-foreground">
              {t.dashboard.todayCheckInTitle}
            </h2>
            {(ctx.role === 'owner' || ctx.role === 'manager') && (
              <Link
                href="/admin/branches"
                className="inline-flex min-h-[44px] items-center px-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
              >
                {t.nav.branches}
              </Link>
            )}
          </div>

          {branchesResult.isErr() || todayAttendanceResult.isErr() ? (
            <Alert tone="error" className="mt-4">
              {isTh
                ? 'ไม่สามารถโหลดสถานะการเข้างานวันนี้ได้'
                : 'Unable to load today check-in status.'}
            </Alert>
          ) : branches.length === 0 ? (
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

                    <div className="flex items-center gap-2">
                      <StatusBadge status={getShiftStatusMeta(shiftState, locale)} />
                      {log && (
                        <ShiftDetailsButton
                          attendanceLogId={log.id}
                          branchName={branch.name}
                          staffName={log.staffName}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Expiring and already-expired documents */}
        {!docsForbidden && (
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-section text-foreground">
                {t.dashboard.expiringDocsTitle}
              </h2>
              <Link
                href="/admin/documents"
                className="inline-flex min-h-[44px] items-center px-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
              >
                {t.common.manage}
              </Link>
            </div>

            {expiringDocsResult.isErr() ? (
              <Alert tone="error" className="mt-4">
                {isTh
                  ? 'ไม่สามารถโหลดรายการเอกสารใกล้หมดอายุได้'
                  : 'Unable to load expiring documents.'}
              </Alert>
            ) : docsToShow.length === 0 ? (
              <p className="mt-4 text-supporting text-muted-foreground">
                {t.dashboard.allDocsUpToDate}
              </p>
            ) : (
              <>
                <div className="mt-4 divide-y divide-border">
                  {docsToShow.slice(0, EXPIRING_LIMIT).map((doc) => {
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
                        <div className="min-w-0 flex-1">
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

                {hiddenDocCount > 0 && (
                  <p className="mt-3 text-caption text-muted-foreground">
                    {t.dashboard.andMore} {hiddenDocCount} {t.dashboard.items}
                  </p>
                )}
              </>
            )}
          </Card>
        )}
      </div>

      {/* Per-branch monthly cashflow breakdown */}
      {!financeForbidden && (
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-section text-foreground">
              {t.dashboard.branchBreakdownTitle} ({monthLabel})
            </h2>
            <Link
              href="/admin/finance"
              className="inline-flex min-h-[44px] items-center px-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
            >
              {t.nav.finance}
            </Link>
          </div>

          {monthlySummaryResult.isErr() ? (
            <Alert tone="error" className="mt-4">
              {isTh
                ? 'ไม่สามารถโหลดสรุปกระแสเงินสดแยกตามสาขาได้'
                : 'Unable to load branch cashflow breakdown.'}
            </Alert>
          ) : !summary || summary.branches.length === 0 ? (
            <p className="mt-4 text-supporting text-muted-foreground">
              {t.dashboard.noFinanceRecords}
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-supporting">
                <thead>
                  <tr className="border-b border-border text-caption text-muted-foreground">
                    <th scope="col" className="py-2 text-left font-semibold">
                      {t.common.branch}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t.finance.income}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t.finance.expense}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t.dashboard.netTitle}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.branches.map((branchSummary) => (
                    <tr key={branchSummary.branchId}>
                      <td className="py-3 pr-3">
                        <Link
                          href={`/admin/finance?branchId=${branchSummary.branchId}`}
                          className="text-body font-semibold text-foreground hover:text-primary-strong hover:underline"
                        >
                          {branchSummary.branchName}
                        </Link>
                        <p className="text-caption tabular-nums text-muted-foreground">
                          {branchSummary.transactionCount}{' '}
                          {branchSummary.transactionCount === 1
                            ? t.dashboard.transactionSingular
                            : t.dashboard.transactionPlural}
                        </p>
                      </td>
                      <td className="py-3 text-right tabular-nums text-success">
                        +{formatThb(branchSummary.totalIncomeSatang)}
                      </td>
                      <td className="py-3 text-right tabular-nums text-error">
                        -{formatThb(branchSummary.totalExpenseSatang)}
                      </td>
                      <td
                        className={`py-3 text-right font-semibold tabular-nums ${
                          branchSummary.netBalanceSatang >= 0
                            ? 'text-foreground'
                            : 'text-error'
                        }`}
                      >
                        {formatThb(branchSummary.netBalanceSatang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border">
                    <th scope="row" className="py-3 text-left text-body font-semibold text-foreground">
                      {t.dashboard.totalRow}
                    </th>
                    <td className="py-3 text-right font-semibold tabular-nums text-success">
                      +{formatThb(summary.totalIncomeSatang)}
                    </td>
                    <td className="py-3 text-right font-semibold tabular-nums text-error">
                      -{formatThb(summary.totalExpenseSatang)}
                    </td>
                    <td
                      className={`py-3 text-right font-semibold tabular-nums ${
                        summary.netBalanceSatang >= 0 ? 'text-foreground' : 'text-error'
                      }`}
                    >
                      {formatThb(summary.netBalanceSatang)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
