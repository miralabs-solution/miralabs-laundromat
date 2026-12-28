import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { container } from '@/lib/container';
import {
  formatDate,
  formatYearMonth,
  getBangkokIsoDate,
  getBangkokYearMonth,
} from '@/lib/format';
import { getServerI18n } from '@/lib/i18n/server';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AddFirstTransactionButton, AddTransactionButton } from './finance-forms';

function parseMonthParam(monthParam?: string): { year: number; month: number; ym: string } {
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split('-').map(Number);
    if (y && m && m >= 1 && m <= 12) {
      return { year: y, month: m, ym: monthParam };
    }
  }
  return getBangkokYearMonth();
}

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; month?: string }>;
}) {
  const [{ branchId, month: monthParam }, { locale, t }] = await Promise.all([
    searchParams,
    getServerI18n(),
  ]);
  const params = new URLSearchParams();
  if (monthParam) params.set('month', monthParam);
  if (branchId) params.set('branchId', branchId);
  const nextPath = params.toString()
    ? `/admin/finance?${params.toString()}`
    : '/admin/finance';

  const ctx = await requireTenantContextOrRedirect(nextPath);
  const isTh = locale === 'th';
  const { year, month, ym } = parseMonthParam(monthParam);
  const monthLabel = formatYearMonth(year, month, locale);

  const monthHref = (y: number, m: number) => {
    const q = new URLSearchParams();
    q.set('month', `${y}-${String(m).padStart(2, '0')}`);
    if (branchId) q.set('branchId', branchId);
    return `/admin/finance?${q.toString()}`;
  };
  const prevMonthHref = monthHref(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1);
  const nextMonthHref = monthHref(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1);

  const [branchesResult, ticketsResult, summaryResult, txResult] = await Promise.all([
    container.org.listBranches(ctx),
    container.asset.listTickets(ctx),
    container.finance.getMonthlySummary(ctx, {
      year,
      month,
      ...(branchId ? { branchId } : {}),
    }),
    container.finance.listTransactions(ctx, {
      year,
      month,
      ...(branchId ? { branchId } : {}),
    }),
  ]);

  const forbidden =
    (summaryResult.isErr() && summaryResult.error.code === 'FORBIDDEN') ||
    (txResult.isErr() && txResult.error.code === 'FORBIDDEN');

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const tickets = ticketsResult.isOk() ? ticketsResult.value.slice(0, 50) : [];
  const summary = summaryResult.isOk() ? summaryResult.value : null;
  const rawTx = txResult.isOk() ? txResult.value : [];

  const ledger = await Promise.all(
    rawTx.map(async (tx) => {
      const receiptUrl = tx.receiptPhotoKey
        ? await container
            .scopedStorage(ctx.orgId)
            .getSignedUrl('shop-media', tx.receiptPhotoKey, 3600)
            .catch(() => null)
        : null;
      return { ...tx, receiptUrl };
    })
  );

  const ledgerGroups = Array.from(
    ledger.reduce((acc, tx) => {
      const key = getBangkokIsoDate(new Date(tx.occurredAt));
      const group = acc.get(key) ?? { key, occurredAt: tx.occurredAt, items: [], netSatang: 0 };
      group.items.push(tx);
      group.netSatang += tx.type === 'income' ? tx.amountSatang : -tx.amountSatang;
      acc.set(key, group);
      return acc;
    }, new Map<string, { key: string; occurredAt: Date; items: typeof ledger; netSatang: number }>()),
    ([, group]) => group
  ).sort((a, b) => b.key.localeCompare(a.key));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.finance}</p>
          <h1 className="mt-1 text-title text-foreground">{t.finance.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">{t.finance.subtitle}</p>
        </div>

        {!forbidden && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Link
              href={prevMonthHref}
              aria-label={t.finance.prevMonth}
              className={buttonClasses({ variant: 'outline', size: 'icon' })}
            >
              <ChevronLeft className="size-4" strokeWidth={2} aria-hidden />
            </Link>

            <form method="GET" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
              {branchId && <input type="hidden" name="branchId" value={branchId} />}
              <Input
                name="month"
                type="month"
                defaultValue={ym}
                aria-label={t.finance.monthFilterLabel}
                className="min-w-0 flex-1 sm:w-44 sm:flex-none"
              />
              <Button type="submit" variant="outline" className="shrink-0">
                {t.common.view}
              </Button>
            </form>

            <Link
              href={nextMonthHref}
              aria-label={t.finance.nextMonth}
              className={buttonClasses({ variant: 'outline', size: 'icon' })}
            >
              <ChevronRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>

            {branches.length > 0 && (
              <AddTransactionButton
                branches={branches}
                tickets={tickets}
                defaultBranchId={branchId}
              />
            )}
          </div>
        )}
      </div>

      {forbidden ? (
        <Alert
          tone="warning"
          title={isTh ? 'ไม่มีสิทธิ์เข้าถึงข้อมูลการเงิน' : 'Permission required'}
        >
          {isTh
            ? 'เฉพาะเจ้าของร้านหรือผู้จัดการเท่านั้นที่สามารถดูและบันทึกรายรับ-รายจ่ายได้'
            : 'Only owners and managers can view and record financial transactions.'}
        </Alert>
      ) : (
        <>
          {summaryResult.isErr() ? (
            <Alert tone="error">
              {isTh
                ? 'ไม่สามารถโหลดสรุปยอดการเงินได้ กรุณาลองใหม่อีกครั้ง'
                : summaryResult.error.message}
            </Alert>
          ) : (
            summary && (
              <section className="grid gap-4 sm:grid-cols-3">
                <Card>
                  <p className="text-caption font-semibold text-muted-foreground">
                    {t.finance.totalIncome} ({monthLabel})
                  </p>
                  <p className="mt-2 text-title tabular-nums text-success">
                    {formatThb(summary.totalIncomeSatang)}
                  </p>
                </Card>
                <Card>
                  <p className="text-caption font-semibold text-muted-foreground">
                    {t.finance.totalExpense} ({monthLabel})
                  </p>
                  <p className="mt-2 text-title tabular-nums text-error">
                    {formatThb(summary.totalExpenseSatang)}
                  </p>
                </Card>
                <Card>
                  <p className="text-caption font-semibold text-muted-foreground">
                    {t.finance.netBalance} ({monthLabel})
                  </p>
                  <p
                    className={`mt-2 text-title tabular-nums ${
                      summary.netBalanceSatang >= 0 ? 'text-foreground' : 'text-error'
                    }`}
                  >
                    {formatThb(summary.netBalanceSatang)}
                  </p>
                </Card>
              </section>
            )
          )}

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
          ) : (
            <>
              <nav
                aria-label={t.common.branch}
                className="flex flex-wrap items-center gap-2"
              >
                <Link
                  href={`/admin/finance?month=${ym}`}
                  aria-current={!branchId ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                    !branchId
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {t.common.allBranches}
                </Link>
                {branches.map((b) => (
                  <Link
                    key={b.id}
                    href={`/admin/finance?month=${ym}&branchId=${b.id}`}
                    aria-current={branchId === b.id ? 'page' : undefined}
                    className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                      branchId === b.id
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {b.name}
                  </Link>
                ))}
              </nav>
            </>
          )}

          {/* Monthly Ledger */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-section text-foreground">
                {t.finance.ledgerTitle} ({monthLabel})
              </h2>
              {ledger.length > 0 && (
                <span className="rounded-full bg-muted px-3 py-1 text-caption font-semibold text-muted-foreground">
                  {ledger.length} {t.finance.entryCount}
                </span>
              )}
            </div>
            {txResult.isErr() ? (
              <Alert tone="error" className="mt-4">
                {isTh
                  ? 'ไม่สามารถโหลดรายการบัญชีประจำเดือนได้ กรุณาลองใหม่อีกครั้ง'
                  : txResult.error.message}
              </Alert>
            ) : ledger.length === 0 ? (
              <div className="mt-4">
                <p className="text-supporting text-muted-foreground">
                  {t.finance.noTransactions}
                </p>
                {branches.length > 0 && (
                  <AddFirstTransactionButton
                    branches={branches}
                    tickets={tickets}
                    defaultBranchId={branchId}
                  />
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {ledgerGroups.map((group) => (
                  <section key={group.key}>
                    <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
                      <h3 className="text-caption font-semibold text-foreground">
                        {formatDate(group.occurredAt, locale)}
                      </h3>
                      <span
                        className={`text-caption font-semibold tabular-nums ${
                          group.netSatang >= 0 ? 'text-muted-foreground' : 'text-error'
                        }`}
                      >
                        {t.finance.dayTotal} {formatThb(group.netSatang)}
                      </span>
                    </div>

                    <div className="divide-y divide-border">
                      {group.items.map((tx) => {
                        const isIncome = tx.type === 'income';
                        const catLabel =
                          t.finance.categories[
                            tx.category as keyof typeof t.finance.categories
                          ] ?? tx.category.replace('_', ' ');
                        const paymentMethodLabel =
                          t.finance.paymentMethods[
                            tx.paymentMethod as keyof typeof t.finance.paymentMethods
                          ] ?? tx.paymentMethod.replace('_', ' ');
                        const DirectionIcon = isIncome ? ArrowDownLeft : ArrowUpRight;
                        return (
                          <div
                            key={tx.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <span
                                aria-hidden
                                className={`mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full ${
                                  isIncome
                                    ? 'bg-success-soft text-success'
                                    : 'bg-error-soft text-error'
                                }`}
                              >
                                <DirectionIcon className="size-4" strokeWidth={2} />
                              </span>

                              <div className="min-w-0">
                                <p className="text-body font-semibold text-foreground">
                                  {catLabel}
                                  <span className="sr-only">
                                    {' '}
                                    — {isIncome ? t.finance.income : t.finance.expense}
                                  </span>
                                </p>
                                <p className="mt-0.5 text-caption text-muted-foreground">
                                  {tx.branchName} • {paymentMethodLabel}
                                  {tx.note ? ` • ${tx.note}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              {tx.receiptUrl && (
                                <a
                                  href={tx.receiptUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-h-[44px] items-center gap-1 px-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
                                >
                                  <ExternalLink className="size-4" strokeWidth={2} aria-hidden />
                                  {t.docs.openFile}
                                </a>
                              )}
                              <span
                                className={`text-body font-semibold tabular-nums ${
                                  isIncome ? 'text-success' : 'text-error'
                                }`}
                              >
                                {isIncome ? '+' : '-'}
                                {formatThb(tx.amountSatang)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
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
