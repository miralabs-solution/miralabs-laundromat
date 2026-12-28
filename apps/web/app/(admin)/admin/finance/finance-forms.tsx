'use client';

import imageCompression from 'browser-image-compression';
import { CheckCircle2, Loader2, Plus, X } from 'lucide-react';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { TicketWithDetails } from '@laundro/mod-asset';
import type { FinanceCategory, PaymentMethod, TransactionType } from '@laundro/mod-finance';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { localizeAdminError } from '@/lib/admin-errors';
import { uploadAdminFile } from '@/lib/admin-upload';
import { getBangkokIsoDate } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { createTransactionAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};

const INCOME_CATEGORIES: FinanceCategory[] = [
  'coin_collection',
  'qr_transfer',
  'other',
];

const EXPENSE_CATEGORIES: FinanceCategory[] = [
  'water',
  'electric',
  'gas',
  'detergent',
  'repair',
  'maid_wage',
  'rent',
  'other',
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
  const { locale, t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createTransactionAction,
    INITIAL_STATE
  );
  const [branchId, setBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? '');
  const [type, setType] = useState<TransactionType>('income');
  const [category, setCategory] = useState<FinanceCategory>('coin_collection');
  const [amountThb, setAmountThb] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [occurredAt, setOccurredAt] = useState(() => getBangkokIsoDate());
  const [relatedTicketId, setRelatedTicketId] = useState('');
  const [note, setNote] = useState('');
  const [receiptPhotoKey, setReceiptPhotoKey] = useState('');
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const branchTickets = useMemo(
    () => tickets.filter((ticket) => ticket.branchId === branchId),
    [tickets, branchId]
  );

  const clearReceiptFile = () => {
    setReceiptPhotoKey('');
    setReceiptFileName(null);
    setUploadError(null);
    setReceiptPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    };
  }, [receiptPreviewUrl]);

  useEffect(() => {
    const nextBranch = defaultBranchId ?? branches[0]?.id ?? '';
    setBranchId(nextBranch);
    setRelatedTicketId('');
  }, [defaultBranchId, branches]);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
    if (state.success) {
      setAmountThb('');
      setRelatedTicketId('');
      setNote('');
      clearReceiptFile();
      toast.success(state.success);
    }
  }, [state]);

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    setRelatedTicketId('');
    clearReceiptFile();
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const allowed = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!allowed.includes(category)) {
      setCategory(allowed[0] ?? 'other');
    }
  };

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

      const uploadedKey = await uploadAdminFile({
        file: compressed,
        filename: 'receipt.webp',
        branchId: branchId || branches[0]?.id || '',
        module: 'finance',
        locale,
        translateError: localizeAdminError,
      });
      setReceiptPhotoKey(uploadedKey);
      setReceiptFileName(file.name);
      setReceiptPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(compressed);
      });
    } catch (err) {
      clearReceiptFile();
      const msg =
        err instanceof Error
          ? err.message
          : localizeAdminError(err, locale);
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.finance.addTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.finance.subtitle}</p>

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="receiptPhotoKey" value={receiptPhotoKey} />

        <div>
          <label
            htmlFor="tx-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.branch} *
          </label>
          <Select
            id="tx-branch"
            name="branchId"
            required
            value={branchId}
            onChange={(e) => handleBranchChange(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="tx-type"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.type} *
          </label>
          <Select
            id="tx-type"
            name="type"
            value={type}
            onChange={(e) => handleTypeChange(e.target.value as TransactionType)}
          >
            <option value="income">{t.finance.income}</option>
            <option value="expense">{t.finance.expense}</option>
          </Select>
        </div>

        <div>
          <label
            htmlFor="tx-category"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.category} *
          </label>
          <Select
            id="tx-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as FinanceCategory)}
          >
            {availableCategories.map((key) => (
              <option key={key} value={key}>
                {t.finance.categories[key]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="tx-amount"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.amountThb} *
          </label>
          <Input
            id="tx-amount"
            name="amountThb"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amountThb}
            onChange={(e) => setAmountThb(e.target.value)}
            placeholder="1250.00"
            className="tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="tx-method"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.paymentMethodLabel}
          </label>
          <Select
            id="tx-method"
            name="paymentMethod"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          >
            <option value="cash">{t.finance.paymentMethods.cash}</option>
            <option value="qr_transfer">{t.finance.paymentMethods.qr_transfer}</option>
            <option value="bank_transfer">{t.finance.paymentMethods.bank_transfer}</option>
            <option value="card">{t.finance.paymentMethods.card}</option>
            <option value="other">{t.finance.paymentMethods.other}</option>
          </Select>
        </div>

        <div>
          <label
            htmlFor="tx-date"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.date}
          </label>
          <Input
            id="tx-date"
            name="occurredAt"
            type="date"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="tx-ticket"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.relatedTicketLabel}
          </label>
          <Select
            id="tx-ticket"
            name="relatedTicketId"
            value={relatedTicketId}
            onChange={(e) => setRelatedTicketId(e.target.value)}
          >
            <option value="">{t.finance.noneOption}</option>
            {branchTickets.map((ticket) => (
              <option key={ticket.id} value={ticket.id}>
                {ticket.assetCode ? `[${ticket.assetCode}] ` : ''}
                {ticket.title}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="tx-receipt"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.finance.receiptPhoto}
          </label>
          <Input
            ref={fileInputRef}
            id="tx-receipt"
            type="file"
            accept="image/*"
            disabled={uploading || isPending}
            onChange={(e) => void handleReceiptChange(e.target.files?.[0])}
            className="py-2.5 text-supporting"
          />
          {receiptPhotoKey && (
            <div className="mt-2 flex items-center gap-2 rounded-md border border-border bg-success-soft p-2">
              {receiptPreviewUrl && (
                <img
                  src={receiptPreviewUrl}
                  alt={t.finance.receiptPhoto}
                  className="size-10 shrink-0 rounded object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-1 text-caption font-semibold text-success">
                  <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
                  {t.finance.receiptAttached}
                </p>
                {receiptFileName && (
                  <p className="truncate text-caption text-muted-foreground">
                    {receiptFileName}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={clearReceiptFile}
                aria-label={t.finance.removeFile}
                className="size-9"
              >
                <X className="size-4" strokeWidth={2} aria-hidden />
              </Button>
            </div>
          )}
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="tx-note"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.notes}
          </label>
          <Input
            id="tx-note"
            name="note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.finance.notePlaceholder}
          />
        </div>

        <div className="flex flex-col justify-end gap-2">
          {(state.error || uploadError) && (
            <Alert tone="error">{state.error ?? uploadError}</Alert>
          )}
          <Button
            type="submit"
            disabled={isPending || uploading}
            aria-busy={isPending || uploading}
            className="w-full"
          >
            {isPending || uploading ? (
              <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <Plus className="size-5" strokeWidth={2} aria-hidden />
            )}
            {uploading
              ? t.common.pleaseWait
              : isPending
                ? t.common.saving
                : t.finance.submitButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}
