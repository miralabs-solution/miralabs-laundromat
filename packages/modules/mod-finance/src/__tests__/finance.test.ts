import { describe, expect, it, vi } from 'vitest';
import type { TenantContext } from '@laundro/kernel';
import { createFinanceUseCases } from '../application/finance.use-cases.js';
import type {
  FinanceRepositoryPort,
  TransactionWithDetails,
} from '../domain/finance.types.js';

describe('@laundro/mod-finance', () => {
  const ownerCtx: TenantContext = {
    orgId: 'org-1',
    userId: 'owner-1',
    role: 'owner',
  };

  const maidCtx: TenantContext = {
    orgId: 'org-1',
    userId: 'maid-1',
    role: 'maid',
  };

  it('rejects non-integer or non-positive satang amounts and forbids maid access', async () => {
    const repo: FinanceRepositoryPort = {
      listTransactions: vi.fn(async () => []),
      createTransaction: vi.fn(),
      updateTransaction: vi.fn(),
    };
    const useCases = createFinanceUseCases({ repo });

    const floatRes = await useCases.createTransaction(ownerCtx, {
      branchId: '11111111-1111-4111-8111-111111111111',
      type: 'income',
      category: 'coin_collection',
      amountSatang: 125.5,
      paymentMethod: 'cash',
    });
    expect(floatRes.isErr()).toBe(true);

    const maidRes = await useCases.createTransaction(maidCtx, {
      branchId: '11111111-1111-4111-8111-111111111111',
      type: 'income',
      category: 'coin_collection',
      amountSatang: 10000,
      paymentMethod: 'cash',
    });
    expect(maidRes.isErr()).toBe(true);
    if (maidRes.isErr()) {
      expect(maidRes.error.code).toBe('FORBIDDEN');
    }
  });

  it('aggregates monthly per-branch income, expense, and net balance in integer satang', async () => {
    const rows: TransactionWithDetails[] = [
      {
        id: 'tx-1',
        orgId: 'org-1',
        branchId: 'b-1',
        branchName: 'Sukhumvit 71',
        createdByName: 'Owner',
        type: 'income',
        category: 'coin_collection',
        amountSatang: 450000,
        paymentMethod: 'cash',
        relatedTicketId: null,
        receiptPhotoKey: null,
        note: null,
        occurredAt: new Date('2026-12-10T00:00:00Z'),
        createdBy: 'owner-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'tx-2',
        orgId: 'org-1',
        branchId: 'b-1',
        branchName: 'Sukhumvit 71',
        createdByName: 'Owner',
        type: 'expense',
        category: 'electric',
        amountSatang: 125050,
        paymentMethod: 'bank_transfer',
        relatedTicketId: null,
        receiptPhotoKey: null,
        note: null,
        occurredAt: new Date('2026-12-12T00:00:00Z'),
        createdBy: 'owner-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const repo: FinanceRepositoryPort = {
      listTransactions: vi.fn(async () => rows),
      createTransaction: vi.fn(),
      updateTransaction: vi.fn(),
    };

    const useCases = createFinanceUseCases({ repo });
    const summary = await useCases.getMonthlySummary(ownerCtx, {
      year: 2026,
      month: 12,
    });

    expect(summary.isOk()).toBe(true);
    if (summary.isOk()) {
      expect(summary.value.totalIncomeSatang).toBe(450000);
      expect(summary.value.totalExpenseSatang).toBe(125050);
      expect(summary.value.netBalanceSatang).toBe(324950);
      expect(summary.value.branches).toHaveLength(1);
    }
  });
});
