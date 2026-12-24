import {
  AppError,
  NotFoundError,
  ValidationError,
  err,
  isAppError,
  ok,
  type Result,
  type TenantContext,
} from '@laundro/kernel';
import type { StoragePort } from '@laundro/ports';
import {
  assertCanAccessFinance,
  buildFinanceReceiptKey,
  createTransactionSchema,
  monthlySummaryQuerySchema,
  updateTransactionSchema,
  type BranchMonthlySummary,
  type CreateTransactionInput,
  type FinanceRepositoryPort,
  type ListTransactionsFilter,
  type MonthlyFinanceSummary,
  type MonthlySummaryQuery,
  type TransactionRecord,
  type TransactionWithDetails,
  type UpdateTransactionInput,
} from '../domain/finance.types.js';

const MEDIA_BUCKET = 'shop-media';

function toAppError(error: unknown, fallbackMessage: string): AppError {
  if (isAppError(error)) {
    return error;
  }
  return new AppError('EXTERNAL_PROVIDER_ERROR', fallbackMessage, error);
}

function getMonthRangeUtc(year: number, month: number): { from: Date; toExclusive: Date } {
  const from = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const toExclusive = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { from, toExclusive };
}

export interface FinanceUseCasesDeps {
  repo: FinanceRepositoryPort;
  storage?: StoragePort;
}

export function createFinanceUseCases({ repo, storage }: FinanceUseCasesDeps) {
  return {
    async listTransactions(
      ctx: TenantContext,
      filter?: ListTransactionsFilter
    ): Promise<Result<TransactionWithDetails[], AppError>> {
      try {
        assertCanAccessFinance(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      try {
        const range =
          filter?.year && filter?.month
            ? getMonthRangeUtc(filter.year, filter.month)
            : undefined;

        const rows = await repo.listTransactions(ctx.orgId, {
          ...(filter?.branchId ? { branchId: filter.branchId } : {}),
          ...(filter?.type ? { type: filter.type } : {}),
          ...(range ?? {}),
        });
        return ok(rows);
      } catch (error) {
        return err(toAppError(error, 'Failed to list financial transactions.'));
      }
    },

    async createTransaction(
      ctx: TenantContext,
      input: CreateTransactionInput
    ): Promise<Result<TransactionRecord, AppError>> {
      try {
        assertCanAccessFinance(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = createTransactionSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid transaction input',
            parsed.error
          )
        );
      }

      try {
        const created = await repo.createTransaction(ctx.orgId, {
          branchId: parsed.data.branchId,
          type: parsed.data.type,
          category: parsed.data.category,
          amountSatang: parsed.data.amountSatang,
          paymentMethod: parsed.data.paymentMethod,
          relatedTicketId: parsed.data.relatedTicketId ?? null,
          receiptPhotoKey: parsed.data.receiptPhotoKey ?? null,
          note: parsed.data.note ?? null,
          occurredAt: parsed.data.occurredAt ?? new Date(),
          createdBy: ctx.userId,
        });
        return ok(created);
      } catch (error) {
        return err(toAppError(error, 'Failed to record financial transaction.'));
      }
    },

    async updateTransaction(
      ctx: TenantContext,
      txId: string,
      input: UpdateTransactionInput
    ): Promise<Result<TransactionRecord, AppError>> {
      try {
        assertCanAccessFinance(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = updateTransactionSchema.safeParse(input);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid transaction update',
            parsed.error
          )
        );
      }

      try {
        const updated = await repo.updateTransaction(ctx.orgId, txId, {
          ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
          ...(parsed.data.paymentMethod !== undefined
            ? { paymentMethod: parsed.data.paymentMethod }
            : {}),
          ...(parsed.data.receiptPhotoKey !== undefined
            ? { receiptPhotoKey: parsed.data.receiptPhotoKey ?? null }
            : {}),
          ...(parsed.data.note !== undefined ? { note: parsed.data.note ?? null } : {}),
        });
        if (!updated) {
          return err(new NotFoundError('Transaction not found.'));
        }
        return ok(updated);
      } catch (error) {
        return err(toAppError(error, 'Failed to update transaction.'));
      }
    },

    async getMonthlySummary(
      ctx: TenantContext,
      query: MonthlySummaryQuery
    ): Promise<Result<MonthlyFinanceSummary, AppError>> {
      try {
        assertCanAccessFinance(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      const parsed = monthlySummaryQuerySchema.safeParse(query);
      if (!parsed.success) {
        return err(
          new ValidationError(
            parsed.error.issues[0]?.message ?? 'Invalid month summary query',
            parsed.error
          )
        );
      }

      try {
        const { from, toExclusive } = getMonthRangeUtc(parsed.data.year, parsed.data.month);
        const rows = await repo.listTransactions(ctx.orgId, {
          ...(parsed.data.branchId ? { branchId: parsed.data.branchId } : {}),
          from,
          toExclusive,
        });

        const byBranch = new Map<string, BranchMonthlySummary>();
        let totalIncomeSatang = 0;
        let totalExpenseSatang = 0;

        for (const tx of rows) {
          const current = byBranch.get(tx.branchId) ?? {
            branchId: tx.branchId,
            branchName: tx.branchName,
            totalIncomeSatang: 0,
            totalExpenseSatang: 0,
            netBalanceSatang: 0,
            transactionCount: 0,
          };

          if (tx.type === 'income') {
            current.totalIncomeSatang += tx.amountSatang;
            totalIncomeSatang += tx.amountSatang;
          } else {
            current.totalExpenseSatang += tx.amountSatang;
            totalExpenseSatang += tx.amountSatang;
          }

          current.netBalanceSatang =
            current.totalIncomeSatang - current.totalExpenseSatang;
          current.transactionCount += 1;
          byBranch.set(tx.branchId, current);
        }

        return ok({
          year: parsed.data.year,
          month: parsed.data.month,
          totalIncomeSatang,
          totalExpenseSatang,
          netBalanceSatang: totalIncomeSatang - totalExpenseSatang,
          branches: Array.from(byBranch.values()),
        });
      } catch (error) {
        return err(toAppError(error, 'Failed to compute monthly finance summary.'));
      }
    },

    async uploadReceiptPhoto(
      ctx: TenantContext,
      params: { branchId: string; buffer: Uint8Array; contentType?: string }
    ): Promise<Result<{ fileKey: string }, AppError>> {
      try {
        assertCanAccessFinance(ctx);
      } catch (error) {
        return err(toAppError(error, 'Forbidden'));
      }

      if (!storage) {
        return err(new AppError('EXTERNAL_PROVIDER_ERROR', 'StoragePort is not configured.'));
      }
      if (!params.branchId.trim()) {
        return err(new ValidationError('branchId is required for receipt upload.'));
      }
      if (params.buffer.byteLength === 0 || params.buffer.byteLength > 350 * 1024) {
        return err(
          new ValidationError('Compressed receipt image must be non-empty and under 300KB.')
        );
      }

      try {
        const path = buildFinanceReceiptKey({
          orgId: ctx.orgId,
          branchId: params.branchId,
        });
        const uploaded = await storage.upload({
          bucket: MEDIA_BUCKET,
          path,
          buffer: params.buffer,
          contentType: params.contentType || 'image/webp',
        });
        return ok(uploaded);
      } catch (error) {
        return err(toAppError(error, 'Failed to upload receipt photo.'));
      }
    },
  };
}

export type FinanceModule = ReturnType<typeof createFinanceUseCases>;
