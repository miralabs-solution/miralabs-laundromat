import Link from 'next/link';
import { container } from '@/lib/container';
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
  const [ctx, { branchId, month: monthParam }, { t }] = await Promise.all([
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
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            {t.nav.finance}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
            {t.finance.title}
          </h1>
          <p className="mt-1 text-sm text-[#646B73]">{t.finance.subtitle}</p>
        </div>

        <form method="GET" className="flex items-center gap-2">
          {branchId && <input type="hidden" name="branchId" value={branchId} />}
          <input
            name="month"
            type="month"
            defaultValue={ym}
            className="rounded-lg border border-[#DCDCD5] bg-white px-3 py-1.5 text-xs text-[#2D3136]"
          />
          <button
            type="submit"
            className="rounded-lg border border-[#E6E5E0] bg-white px-3 py-1.5 text-xs font-medium text-[#2D3136] hover:bg-[#F2F2EE]"
          >
            {t.common.view}
          </button>
        </form>
      </div>

      {/* Monthly Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">
            {t.finance.totalIncome} ({ym})
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#2D5A52]">
            {formatThb(summary.totalIncomeSatang)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">
            {t.finance.totalExpense} ({ym})
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#8F3B3B]">
            {formatThb(summary.totalExpenseSatang)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6E5E0] bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#646B73]">
            {t.finance.netBalance} ({ym})
          </p>
          <p
            className={`mt-2 text-2xl font-semibold ${
              summary.netBalanceSatang >= 0 ? 'text-[#2D3136]' : 'text-[#8F3B3B]'
            }`}
          >
            {formatThb(summary.netBalanceSatang)}
          </p>
        </div>
      </section>

      {branches.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/finance?month=${ym}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                !branchId
                  ? 'bg-[#2D3136] text-white'
                  : 'border border-[#E6E5E0] bg-white text-[#646B73]'
              }`}
            >
              {t.common.allBranches}
            </Link>
            {branches.map((b) => (
              <Link
                key={b.id}
                href={`/admin/finance?month=${ym}&branchId=${b.id}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  branchId === b.id
                    ? 'bg-[#2D3136] text-white'
                    : 'border border-[#E6E5E0] bg-white text-[#646B73]'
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
      <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#2D3136]">
          {t.finance.ledgerTitle} ({ym})
        </h2>
        {ledger.length === 0 ? (
          <p className="mt-4 text-sm text-[#646B73]">{t.finance.noTransactions}</p>
        ) : (
          <div className="mt-4 divide-y divide-[#EFEFEA]">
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
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          tx.type === 'income'
                            ? 'bg-[#E9F3F0] text-[#2D5A52]'
                            : 'bg-[#FBEAE5] text-[#9A4028]'
                        }`}
                      >
                        {tx.type === 'income' ? t.finance.income : t.finance.expense}
                      </span>
                      <span className="text-sm font-medium text-[#2D3136]">
                        {catLabel}
                      </span>
                      <span className="text-xs text-[#646B73]">• {tx.branchName}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#646B73]">
                      {tx.occurredAt.toISOString().slice(0, 10)} •{' '}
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
                        className="text-xs font-medium text-[#3B6E6C] hover:underline"
                      >
                        {t.docs.openFile}
                      </a>
                    )}
                    <span
                      className={`font-mono text-sm font-semibold ${
                        tx.type === 'income' ? 'text-[#2D5A52]' : 'text-[#8F3B3B]'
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
      </section>
    </div>
  );
}
