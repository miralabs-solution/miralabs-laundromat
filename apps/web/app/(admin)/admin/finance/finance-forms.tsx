'use client';

import imageCompression from 'browser-image-compression';
import { useActionState, useState } from 'react';
import type { TicketWithDetails } from '@laundro/mod-asset';
import type { FinanceCategory } from '@laundro/mod-finance';
import type { Branch } from '@laundro/mod-org';
import { createTransactionAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};

const CATEGORY_OPTIONS: Array<{ value: FinanceCategory; label: string; group: 'income' | 'expense' | 'both' }> = [
  { value: 'coin_collection', label: 'Coin Collection', group: 'income' },
  { value: 'qr_transfer', label: 'QR Transfer Income', group: 'income' },
  { value: 'water', label: 'Water Bill', group: 'expense' },
  { value: 'electric', label: 'Electricity Bill', group: 'expense' },
  { value: 'gas', label: 'LPG Gas', group: 'expense' },
  { value: 'detergent', label: 'Detergent / Softener', group: 'expense' },
  { value: 'repair', label: 'Machine Repair', group: 'expense' },
  { value: 'maid_wage', label: 'Maid Wage', group: 'expense' },
  { value: 'rent', label: 'Branch Rent', group: 'expense' },
  { value: 'other', label: 'Other', group: 'both' },
];

export function QuickAddTransactionForm({
  branches,
  tickets,
  defaultBranchId,
}: {
  branches: Branch[];
  tickets: TicketWithDetails[];
  defaultBranchId?: string;
}) {
  const [state, dispatch, isPending] = useActionState(
    createTransactionAction,
    INITIAL_STATE
  );
  const [branchId, setBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? '');
  const [receiptPhotoKey, setReceiptPhotoKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleReceiptChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.2,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
        fileType: 'image/webp',
        initialQuality: 0.75,
      });

      const form = new FormData();
      form.append('file', compressed, 'receipt.webp');
      form.append('branchId', branchId || branches[0]?.id || '');
      form.append('module', 'finance');

      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const data = (await res.json()) as { fileKey?: string; error?: string };
      if (!res.ok || !data.fileKey) {
        throw new Error(data.error ?? 'Receipt upload failed.');
      }
      setReceiptPhotoKey(data.fileKey);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">
        Quick Add Coin-Run / Expense
      </h2>
      <p className="mt-0.5 text-xs text-[#646B73]">
        All amounts are stored internally as integer satang for exact accounting.
      </p>

      {(state.error || uploadError) && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2.5 text-sm text-[#8F3B3B]">
          {state.error ?? uploadError}
        </div>
      )}
      {state.success && (
        <div className="mt-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-2.5 text-sm text-[#2D5A52]">
          {state.success}
        </div>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="receiptPhotoKey" value={receiptPhotoKey} />

        <div>
          <label htmlFor="tx-branch" className="block text-xs font-medium text-[#646B73]">
            Branch *
          </label>
          <select
            id="tx-branch"
            name="branchId"
            required
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-type" className="block text-xs font-medium text-[#646B73]">
            Type *
          </label>
          <select
            id="tx-type"
            name="type"
            defaultValue="income"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-category" className="block text-xs font-medium text-[#646B73]">
            Category *
          </label>
          <select
            id="tx-category"
            name="category"
            defaultValue="coin_collection"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-amount" className="block text-xs font-medium text-[#646B73]">
            Amount (THB) *
          </label>
          <input
            id="tx-amount"
            name="amountThb"
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="1250.00"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="tx-method" className="block text-xs font-medium text-[#646B73]">
            Payment Method
          </label>
          <select
            id="tx-method"
            name="paymentMethod"
            defaultValue="cash"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="cash">Cash / Coin Box</option>
            <option value="qr_transfer">PromptPay / QR</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-date" className="block text-xs font-medium text-[#646B73]">
            Date
          </label>
          <input
            id="tx-date"
            name="occurredAt"
            type="date"
            defaultValue={new Date().toISOString().slice(0, 10)}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="tx-ticket" className="block text-xs font-medium text-[#646B73]">
            Related Ticket (Optional)
          </label>
          <select
            id="tx-ticket"
            name="relatedTicketId"
            defaultValue=""
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          >
            <option value="">None</option>
            {tickets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.assetCode ? `[${t.assetCode}] ` : ''}
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-receipt" className="block text-xs font-medium text-[#646B73]">
            Receipt Photo (Optional)
          </label>
          <input
            id="tx-receipt"
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => void handleReceiptChange(e.target.files?.[0])}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-2.5 py-1.5 text-xs"
          />
          {receiptPhotoKey && (
            <p className="mt-1 text-[11px] font-medium text-[#2D5A52]">
              Receipt compressed &amp; attached ✓
            </p>
          )}
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="tx-note" className="block text-xs font-medium text-[#646B73]">
            Note
          </label>
          <input
            id="tx-note"
            name="note"
            type="text"
            placeholder="Weekly coin collection box #1-#6"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending || uploading}
            className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {uploading ? 'Uploading...' : isPending ? 'Saving...' : 'Record Entry'}
          </button>
        </div>
      </form>
    </section>
  );
}
