import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { container } from '@/lib/container';
import { formatDate } from '@/lib/format';
import { getServerI18n } from '@/lib/i18n/server';
import { formatSatangToThb as formatThb } from '@/lib/money';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { QuickAddTransactionForm } from './finance-forms';

function parseMonthParam(monthParam?: string): { year: number; month: number; ym: string } {
  const now = new Date();
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split('-').map(Number);
    if (y && m && m >= 1 && m <= 12) {
      return { year: y, month: m, ym: monthParam };
    }
  }
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  return { year, month, ym: `${year}-${String(month).padStart(2, '0')}` };
}

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; month?: string }>;
}) {
  const [ctx, { branchId, month: monthParam }, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    searchParams,
    getServerI18n(),
  ]);
  const { year, month, ym } = parseMonthParam(monthParam);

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

  const branches = branchesResult.isOk() ? branchesResult.value : [];
  const tickets = ticketsResult.isOk() ? ticketsResult.value.slice(0, 20) : [];
  const summary = summaryResult.isOk()
    ? summaryResult.value
    : {
        year,
        month,
        totalIncomeSatang: 0,
        totalExpenseSatang: 0,
        netBalanceSatang: 0,
        branches: [],
      };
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary-strong">{t.nav.finance}</p>
          <h1 className="mt-1 text-title text-foreground">{t.finance.title}</h1>
          <p className="mt-1 text-supporting text-muted-foreground">{t.finance.subtitle}</p>
        </div>

        <form method="GET" className="flex items-center gap-2">
          {branchId && <input type="hidden" name="branchId" value={branchId} />}
          <Input name="month" type="month" defaultValue={ym} className="w-44" />
          <Button type="submit" variant="outline">
            {t.common.view}
          </Button>
        </form>
      </div>

      {/* Monthly Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.finance.totalIncome} ({ym})
          </p>
          <p className="mt-2 text-title tabular-nums text-success">
            {formatThb(summary.totalIncomeSatang)}
          </p>
        </Card>
        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.finance.totalExpense} ({ym})
          </p>
          <p className="mt-2 text-title tabular-nums text-error">
            {formatThb(summary.totalExpenseSatang)}
          </p>
        </Card>
        <Card>
          <p className="text-caption font-semibold text-muted-foreground">
            {t.finance.netBalance} ({ym})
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

      {branches.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/finance?month=${ym}`}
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
                className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                  branchId === b.id
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {b.name}
              </Link>
            ))}
          </div>

          <QuickAddTransactionForm
            branches={branches}
            tickets={tickets}
            defaultBranchId={branchId}
          />
        </>
      )}

      {/* Monthly Ledger */}
      <Card>
        <h2 className="text-section text-foreground">
          {t.finance.ledgerTitle} ({ym})
        </h2>
        {ledger.length === 0 ? (
          <p className="mt-4 text-supporting text-muted-foreground">
            {t.finance.noTransactions}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {ledger.map((tx) => {
              const catLabel =
                t.finance.categories[
                  tx.category as keyof typeof t.finance.categories
                ] ?? tx.category.replace('_', ' ');
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={{
                          label: tx.type === 'income' ? t.finance.income : t.finance.expense,
                          tone: tx.type === 'income' ? 'success' : 'error',
                          icon: tx.type === 'income' ? 'check' : 'alert',
                        }}
                      />
                      <span className="text-body font-semibold text-foreground">
                        {catLabel}
                      </span>
                      <span className="text-caption text-muted-foreground">
                        • {tx.branchName}
                      </span>
                    </div>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {formatDate(tx.occurredAt, locale)} •{' '}
                      {tx.paymentMethod.replace('_', ' ')}
                      {tx.note ? ` • ${tx.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    {tx.receiptUrl && (
                      <a
                        href={tx.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-supporting font-semibold text-primary hover:text-primary-strong hover:underline"
                      >
                        <ExternalLink className="size-4" strokeWidth={2} aria-hidden />
                        {t.docs.openFile}
                      </a>
                    )}
                    <span
                      className={`text-body font-semibold tabular-nums ${
                        tx.type === 'income' ? 'text-success' : 'text-error'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatThb(tx.amountSatang)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
