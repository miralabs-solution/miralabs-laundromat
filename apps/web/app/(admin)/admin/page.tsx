import { ArrowRight, Plus, Wrench } from 'lucide-react';
import Link from 'next/link';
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
import { getShiftStatusMeta } from '@/lib/status';
import { ShiftDetailsButton } from './shift-details-dialog';

export default async function AdminDashboardPage() {
  const [ctx, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect('/admin'),
    getServerI18n(),
  ]);
  const isTh = locale === 'th';

  const now = new Date();
  const { year, month } = getBangkokYearMonth(now);
  const monthLabel = formatYearMonth(year, month, locale);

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
  const expiringDocs = expiringDocsResult.isOk() ? expiringDocsResult.value : null;

  const latestAttendanceByBranch = pickLatestAttendanceByBranch(todayAttendance);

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

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!financeForbidden && (
          <>
            <Card>
              <p className="text-caption font-semibold text-muted-foreground">
                {t.dashboard.incomeSuffix} ({monthLabel})
              </p>
              {summary ? (
                <>
                  <p className="mt-2 text-title tabular-nums text-success">
                    {formatThb(summary.totalIncomeSatang)}
                  </p>
                  <p className="mt-1 text-caption tabular-nums text-muted-foreground">
                    {t.dashboard.netLabel} {formatThb(summary.netBalanceSatang)}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-supporting text-error">
                  {isTh ? 'โหลดข้อมูลไม่สำเร็จ' : 'Unavailable'}
                </p>
              )}
            </Card>

            <Card>
              <p className="text-caption font-semibold text-muted-foreground">
                {t.dashboard.expenseSuffix} ({monthLabel})
              </p>
              {summary ? (
                <>
                  <p className="mt-2 text-title tabular-nums text-error">
                    {formatThb(summary.totalExpenseSatang)}
                  </p>
                  <p className="mt-1 text-caption tabular-nums text-muted-foreground">
                    {t.dashboard.acrossBranches} {summary.branches.length}{' '}
                    {summary.branches.length === 1
                      ? t.dashboard.activeBranch
                      : t.dashboard.activeBranches}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-supporting text-error">
                  {isTh ? 'โหลดข้อมูลไม่สำเร็จ' : 'Unavailable'}
                </p>
              )}
            </Card>
          </>
        )}

        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.dashboard.openTickets}
          </p>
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
            <p className="mt-2 text-supporting text-error">
              {isTh ? 'โหลดข้อมูลไม่สำเร็จ' : 'Unavailable'}
            </p>
          )}
        </Card>

        {!docsForbidden && (
          <Card>
            <p className="text-caption font-semibold text-muted-foreground">
              {t.dashboard.expiringDocs}
            </p>
            {expiringDocs ? (
              <p
                className={`mt-2 text-title tabular-nums ${
                  expiringDocs.length > 0 ? 'text-warning' : 'text-foreground'
                }`}
              >
                {expiringDocs.length}
              </p>
            ) : (
              <p className="mt-2 text-supporting text-error">
                {isTh ? 'โหลดข้อมูลไม่สำเร็จ' : 'Unavailable'}
              </p>
            )}
            <Link
              href="/admin/documents"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-primary hover:text-primary-strong hover:underline"
            >
              {t.dashboard.openDocVault}
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
            </Link>
          </Card>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's Maid Check-in Status per Branch */}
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

        {/* Expiring Documents Alert List */}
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
            ) : !expiringDocs || expiringDocs.length === 0 ? (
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
        )}
      </div>

      {/* Per-Branch Monthly Cashflow Breakdown */}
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
            <div className="mt-4 divide-y divide-border">
              {summary.branches.map((branchSummary) => (
                <div
                  key={branchSummary.branchId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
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
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-supporting tabular-nums">
                    <span className="text-success">
                      +{formatThb(branchSummary.totalIncomeSatang)}
                    </span>
                    <span className="text-error">
                      -{formatThb(branchSummary.totalExpenseSatang)}
                    </span>
                    <span
                      className={`font-semibold ${
                        branchSummary.netBalanceSatang >= 0 ? 'text-foreground' : 'text-error'
                      }`}
                    >
                      {t.dashboard.netLabel} {formatThb(branchSummary.netBalanceSatang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
