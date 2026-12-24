import { z } from 'zod';
import { ForbiddenError, ValidationError, type TenantContext } from '@laundro/kernel';

export const transactionTypeSchema = z.enum(['income', 'expense']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

export const financeCategorySchema = z.enum([
  'coin_collection',
  'qr_transfer',
  'water',
  'electric',
  'gas',
  'detergent',
  'repair',
  'maid_wage',
  'rent',
  'other',
]);
export type FinanceCategory = z.infer<typeof financeCategorySchema>;

export const paymentMethodSchema = z.enum([
  'cash',
  'qr_transfer',
  'bank_transfer',
  'card',
  'other',
]);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const createTransactionSchema = z.object({
  branchId: z.string().uuid('Valid branchId is required'),
  type: transactionTypeSchema,
  category: financeCategorySchema,
  amountSatang: z
    .number()
    .int('Amount must be an integer in satang')
    .positive('Amount must be greater than zero satang'),
  paymentMethod: paymentMethodSchema.default('cash'),
  relatedTicketId: z.string().uuid().optional().nullable(),
  receiptPhotoKey: z.string().trim().min(5).optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
  occurredAt: z.coerce.date().optional(),
});

export const updateTransactionSchema = z.object({
  category: financeCategorySchema.optional(),
  paymentMethod: paymentMethodSchema.optional(),
  receiptPhotoKey: z.string().trim().min(5).optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const monthlySummaryQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  branchId: z.string().uuid().optional(),
});

export type CreateTransactionInput = z.input<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.input<typeof updateTransactionSchema>;
export type MonthlySummaryQuery = z.input<typeof monthlySummaryQuerySchema>;

export interface TransactionRecord {
  id: string;
  orgId: string;
  branchId: string;
  type: TransactionType;
  category: string;
  amountSatang: number;
  paymentMethod: string;
  relatedTicketId: string | null;
  receiptPhotoKey: string | null;
  note: string | null;
  occurredAt: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransactionWithDetails extends TransactionRecord {
  branchName: string;
  createdByName: string;
}

export interface BranchMonthlySummary {
  branchId: string;
  branchName: string;
  totalIncomeSatang: number;
  totalExpenseSatang: number;
  netBalanceSatang: number;
  transactionCount: number;
}

export interface MonthlyFinanceSummary {
  year: number;
  month: number;
  totalIncomeSatang: number;
  totalExpenseSatang: number;
  netBalanceSatang: number;
  branches: BranchMonthlySummary[];
}

export interface ListTransactionsFilter {
  branchId?: string;
  type?: TransactionType;
  year?: number;
  month?: number;
}

export function assertCanAccessFinance(ctx: TenantContext): void {
  if (ctx.role !== 'owner' && ctx.role !== 'manager') {
    throw new ForbiddenError('Only owners or managers can access financial records.');
  }
}

export function buildFinanceReceiptKey(params: {
  orgId: string;
  branchId: string;
  date?: Date;
  uuid?: string;
}): string {
  const orgId = params.orgId.trim();
  const branchId = params.branchId.trim();
  if (!orgId || !branchId) {
    throw new ValidationError('orgId and branchId are required for receipt storage keys.');
  }
  const now = params.date ?? new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const id = params.uuid ?? globalThis.crypto.randomUUID();
  return `${orgId}/${branchId}/finance/${year}-${month}/${id}.webp`;
}

export interface FinanceRepositoryPort {
  listTransactions(
    orgId: string,
    filter?: {
      branchId?: string;
      type?: TransactionType;
      from?: Date;
      toExclusive?: Date;
    }
  ): Promise<TransactionWithDetails[]>;
  createTransaction(
    orgId: string,
    data: {
      branchId: string;
      type: TransactionType;
      category: FinanceCategory;
      amountSatang: number;
      paymentMethod: PaymentMethod;
      relatedTicketId: string | null;
      receiptPhotoKey: string | null;
      note: string | null;
      occurredAt: Date;
      createdBy: string;
    }
  ): Promise<TransactionRecord>;
  updateTransaction(
    orgId: string,
    txId: string,
    data: Partial<{
      category: FinanceCategory;
      paymentMethod: PaymentMethod;
      receiptPhotoKey: string | null;
      note: string | null;
    }>
  ): Promise<TransactionRecord | null>;
}
