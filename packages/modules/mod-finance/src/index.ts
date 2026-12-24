import type { DbClient } from '@laundro/db';
import type { StoragePort } from '@laundro/ports';
import {
  createFinanceUseCases,
  type FinanceModule,
} from './application/finance.use-cases.js';
import { DrizzleFinanceRepository } from './infrastructure/drizzle-finance.repo.js';

export type {
  BranchMonthlySummary,
  CreateTransactionInput,
  FinanceCategory,
  ListTransactionsFilter,
  MonthlyFinanceSummary,
  MonthlySummaryQuery,
  PaymentMethod,
  TransactionRecord,
  TransactionType,
  TransactionWithDetails,
  UpdateTransactionInput,
} from './domain/finance.types.js';
export {
  buildFinanceReceiptKey,
  createTransactionSchema,
  financeCategorySchema,
  monthlySummaryQuerySchema,
  paymentMethodSchema,
  transactionTypeSchema,
  updateTransactionSchema,
} from './domain/finance.types.js';
export type { FinanceModule };

export interface CreateFinanceModuleDeps {
  db: DbClient;
  storage?: StoragePort;
}

export function createFinanceModule({ db, storage }: CreateFinanceModuleDeps): FinanceModule {
  const repo = new DrizzleFinanceRepository(db);
  return createFinanceUseCases({ repo, storage });
}
