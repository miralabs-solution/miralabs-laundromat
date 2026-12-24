import { and, desc, eq, gte, lt, type SQL } from 'drizzle-orm';
import {
  branches,
  createScopedRepo,
  transactions,
  users,
  type DbClient,
} from '@laundro/db';
import { ExternalProviderError, NotFoundError } from '@laundro/kernel';
import type {
  FinanceCategory,
  FinanceRepositoryPort,
  PaymentMethod,
  TransactionRecord,
  TransactionType,
  TransactionWithDetails,
} from '../domain/finance.types.js';

function translatePgError(error: unknown, fallbackMessage: string): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (code === '23503') {
    throw new NotFoundError('Referenced branch, ticket, or user does not exist.', error);
  }

  throw new ExternalProviderError(fallbackMessage, error, { provider: 'postgres' });
}

export class DrizzleFinanceRepository implements FinanceRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async listTransactions(
    orgId: string,
    filter?: {
      branchId?: string;
      type?: TransactionType;
      from?: Date;
      toExclusive?: Date;
    }
  ): Promise<TransactionWithDetails[]> {
    try {
      const conditions: SQL[] = [eq(transactions.orgId, orgId)];
      if (filter?.branchId) {
        conditions.push(eq(transactions.branchId, filter.branchId));
      }
      if (filter?.type) {
        conditions.push(eq(transactions.type, filter.type));
      }
      if (filter?.from) {
        conditions.push(gte(transactions.occurredAt, filter.from));
      }
      if (filter?.toExclusive) {
        conditions.push(lt(transactions.occurredAt, filter.toExclusive));
      }

      return await this.db
        .select({
          id: transactions.id,
          orgId: transactions.orgId,
          branchId: transactions.branchId,
          type: transactions.type,
          category: transactions.category,
          amountSatang: transactions.amountSatang,
          paymentMethod: transactions.paymentMethod,
          relatedTicketId: transactions.relatedTicketId,
          receiptPhotoKey: transactions.receiptPhotoKey,
          note: transactions.note,
          occurredAt: transactions.occurredAt,
          createdBy: transactions.createdBy,
          createdAt: transactions.createdAt,
          updatedAt: transactions.updatedAt,
          branchName: branches.name,
          createdByName: users.displayName,
        })
        .from(transactions)
        .innerJoin(branches, eq(transactions.branchId, branches.id))
        .innerJoin(users, eq(transactions.createdBy, users.id))
        .where(and(...conditions))
        .orderBy(desc(transactions.occurredAt));
    } catch (error) {
      translatePgError(error, 'Failed to list transactions.');
    }
  }

  async createTransaction(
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
  ): Promise<TransactionRecord> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [created] = await repo.insert(transactions, data);
      if (!created) {
        throw new ExternalProviderError('Failed to insert transaction.');
      }
      return created;
    } catch (error) {
      translatePgError(error, 'Failed to create transaction.');
    }
  }

  async updateTransaction(
    orgId: string,
    txId: string,
    data: Partial<{
      category: FinanceCategory;
      paymentMethod: PaymentMethod;
      receiptPhotoKey: string | null;
      note: string | null;
    }>
  ): Promise<TransactionRecord | null> {
    try {
      const repo = createScopedRepo(this.db, orgId);
      const [updated] = await repo.update(
        transactions,
        { ...data, updatedAt: new Date() },
        eq(transactions.id, txId)
      );
      return updated ?? null;
    } catch (error) {
      translatePgError(error, 'Failed to update transaction.');
    }
  }
}
