'use client';

import imageCompression from 'browser-image-compression';
import { CheckCircle2, Loader2, Plus, Receipt, Wallet, X } from 'lucide-react';
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { TicketWithDetails } from '@laundro/mod-asset';
import type { FinanceCategory, PaymentMethod, TransactionType } from '@laundro/mod-finance';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { localizeAdminError } from '@/lib/admin-errors';
import { uploadAdminFile } from '@/lib/admin-upload';
import { getBangkokIsoDate } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { createTransactionAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};
/** Radix Select forbids an empty item value, so "no linked ticket" needs a sentinel. */
const NO_TICKET_VALUE = '__none__';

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

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-supporting font-semibold text-foreground"
    >
      {children}
    </label>
  );
}

function FormSection({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Receipt;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-caption font-semibold tracking-wide text-primary-strong uppercase">
        <Icon className="size-4" strokeWidth={2} aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}

function TransactionFormDialog({
  branches,
  tickets,
  defaultBranchId,
  trigger,
}: {
  branches: Branch[];
  tickets: TicketWithDetails[];
  defaultBranchId?: string;
  trigger: React.ReactNode;
}) {
  const { locale, t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createTransactionAction,
    INITIAL_STATE
  );

  const [open, setOpen] = useState(false);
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
  const handledStateRef = useRef<ActionState | null>(null);

  const busy = isPending || uploading;
  const availableCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const branchTickets = useMemo(
    () => tickets.filter((ticket) => ticket.branchId === branchId),
    [tickets, branchId]
  );

  const clearReceiptFile = useCallback(() => {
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
  }, []);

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

  const resetForm = useCallback(() => {
    setBranchId(defaultBranchId ?? branches[0]?.id ?? '');
    setType('income');
    setCategory('coin_collection');
    setAmountThb('');
    setPaymentMethod('cash');
    setOccurredAt(getBangkokIsoDate());
    setRelatedTicketId('');
    setNote('');
    clearReceiptFile();
  }, [branches, defaultBranchId, clearReceiptFile]);

  useEffect(() => {
    if (handledStateRef.current === state) return;
    handledStateRef.current = state;

    if (state.error) toast.error(state.error);
    if (!state.success) return;

    toast.success(state.success);
    resetForm();
    setOpen(false);
  }, [state, resetForm]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    if (!nextOpen) resetForm();
    setOpen(nextOpen);
  };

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
      const msg = err instanceof Error ? err.message : localizeAdminError(err, locale);
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl" closeLabel={t.common.cancel}>
        <DialogHeader>
          <DialogTitle>{t.finance.addTitle}</DialogTitle>
          <DialogDescription>{t.finance.addDialogDesc}</DialogDescription>
        </DialogHeader>

        <form action={dispatch} className="contents">
          <input type="hidden" name="receiptPhotoKey" value={receiptPhotoKey} />

          <DialogBody className="space-y-7">
            <FormSection icon={Receipt} title={t.finance.sectionEntry}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="tx-branch">{t.common.branch} *</FieldLabel>
                  <Select
                    name="branchId"
                    required
                    value={branchId}
                    onValueChange={handleBranchChange}
                  >
                    <SelectTrigger id="tx-branch">
                      <SelectValue placeholder={t.common.branch} />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor="tx-date">{t.finance.date}</FieldLabel>
                  <Input
                    id="tx-date"
                    name="occurredAt"
                    type="date"
                    value={occurredAt}
                    onChange={(e) => setOccurredAt(e.target.value)}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="tx-type">{t.finance.type} *</FieldLabel>
                  <Select
                    name="type"
                    value={type}
                    onValueChange={(value) => handleTypeChange(value as TransactionType)}
                  >
                    <SelectTrigger id="tx-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">{t.finance.income}</SelectItem>
                      <SelectItem value="expense">{t.finance.expense}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor="tx-category">{t.finance.category} *</FieldLabel>
                  <Select
                    name="category"
                    value={category}
                    onValueChange={(value) => setCategory(value as FinanceCategory)}
                  >
                    <SelectTrigger id="tx-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCategories.map((key) => (
                        <SelectItem key={key} value={key}>
                          {t.finance.categories[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="tx-amount">{t.finance.amountThb} *</FieldLabel>
                  <Input
                    id="tx-amount"
                    name="amountThb"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    required
                    value={amountThb}
                    onChange={(e) => setAmountThb(e.target.value)}
                    placeholder="1250.00"
                    className="tabular-nums"
                  />
                </div>
              </div>
            </FormSection>

            <FormSection icon={Wallet} title={t.finance.sectionPayment}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="tx-method">
                    {t.finance.paymentMethodLabel}
                  </FieldLabel>
                  <Select
                    name="paymentMethod"
                    value={paymentMethod}
                    onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}
                  >
                    <SelectTrigger id="tx-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">{t.finance.paymentMethods.cash}</SelectItem>
                      <SelectItem value="qr_transfer">
                        {t.finance.paymentMethods.qr_transfer}
                      </SelectItem>
                      <SelectItem value="bank_transfer">
                        {t.finance.paymentMethods.bank_transfer}
                      </SelectItem>
                      <SelectItem value="card">{t.finance.paymentMethods.card}</SelectItem>
                      <SelectItem value="other">{t.finance.paymentMethods.other}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor="tx-ticket">
                    {t.finance.relatedTicketLabel}
                  </FieldLabel>
                  <input type="hidden" name="relatedTicketId" value={relatedTicketId} />
                  <Select
                    value={relatedTicketId || NO_TICKET_VALUE}
                    onValueChange={(value) =>
                      setRelatedTicketId(value === NO_TICKET_VALUE ? '' : value)
                    }
                  >
                    <SelectTrigger id="tx-ticket">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_TICKET_VALUE}>{t.finance.noneOption}</SelectItem>
                      {branchTickets.map((ticket) => (
                        <SelectItem key={ticket.id} value={ticket.id}>
                          {ticket.assetCode ? `[${ticket.assetCode}] ` : ''}
                          {ticket.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="tx-note">{t.common.notes}</FieldLabel>
                  <Input
                    id="tx-note"
                    name="note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.finance.notePlaceholder}
                  />
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="tx-receipt">{t.finance.receiptPhoto}</FieldLabel>
                  <Input
                    ref={fileInputRef}
                    id="tx-receipt"
                    type="file"
                    accept="image/*"
                    disabled={busy}
                    onChange={(e) => void handleReceiptChange(e.target.files?.[0])}
                    className="py-2.5 text-supporting"
                  />
                  {uploading && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-caption text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" strokeWidth={2} aria-hidden />
                      {t.common.pleaseWait}
                    </p>
                  )}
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
                          <CheckCircle2
                            className="size-3.5 shrink-0"
                            strokeWidth={2}
                            aria-hidden
                          />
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
                        className="size-11"
                      >
                        <X className="size-4" strokeWidth={2} aria-hidden />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </FormSection>

            {(state.error || uploadError) && (
              <Alert tone="error">{state.error ?? uploadError}</Alert>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
              {uploading
                ? t.common.pleaseWait
                : isPending
                  ? t.common.saving
                  : t.finance.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddTransactionButton({
  branches,
  tickets,
  defaultBranchId,
}: {
  branches: Branch[];
  tickets: TicketWithDetails[];
  defaultBranchId?: string;
}) {
  const { t } = useI18n();
  return (
    <TransactionFormDialog
      branches={branches}
      tickets={tickets}
      defaultBranchId={defaultBranchId}
      trigger={
        <Button>
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.finance.submitButton}
        </Button>
      }
    />
  );
}

export function AddFirstTransactionButton({
  branches,
  tickets,
  defaultBranchId,
}: {
  branches: Branch[];
  tickets: TicketWithDetails[];
  defaultBranchId?: string;
}) {
  const { t } = useI18n();
  return (
    <TransactionFormDialog
      branches={branches}
      tickets={tickets}
      defaultBranchId={defaultBranchId}
      trigger={
        <Button variant="outline" size="sm" className="mt-3">
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.finance.addFirstTransaction}
        </Button>
      }
    />
  );
}
