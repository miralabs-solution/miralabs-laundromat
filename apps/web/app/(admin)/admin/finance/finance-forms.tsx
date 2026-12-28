'use client';

import imageCompression from 'browser-image-compression';
import { Loader2, Plus } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { TicketWithDetails } from '@laundro/mod-asset';
import type { FinanceCategory, PaymentMethod, TransactionType } from '@laundro/mod-finance';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { uploadAdminFile } from '@/lib/admin-upload';
import { getBangkokIsoDate } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { createTransactionAction, type ActionState } from '../actions';

const INITIAL_STATE: ActionState = {};

const CATEGORY_KEYS: FinanceCategory[] = [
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
  const isTh = locale === 'th';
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
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultBranchId) {
      setBranchId(defaultBranchId);
    }
  }, [defaultBranchId]);

  useEffect(() => {
    if (state.success) {
      setAmountThb('');
      setRelatedTicketId('');
      setNote('');
      setReceiptPhotoKey('');
      setUploadError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.success(state.success);
    }
  }, [state]);

  const handleBranchChange = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    setReceiptPhotoKey('');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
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
      });
      setReceiptPhotoKey(uploadedKey);
    } catch (err) {
      setReceiptPhotoKey('');
      setUploadError(
        err instanceof Error
          ? err.message
          : isTh
            ? 'อัปโหลดรูปใบเสร็จไม่สำเร็จ'
            : 'Receipt upload failed.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.finance.addTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.finance.subtitle}</p>

      {(state.error || uploadError) && (
        <Alert tone="error" className="mt-4">
          {state.error ?? uploadError}
        </Alert>
      )}
      {state.success && (
        <Alert tone="success" className="mt-4">
          {state.success}
        </Alert>
      )}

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
            onChange={(e) => setType(e.target.value as TransactionType)}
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
            {CATEGORY_KEYS.map((key) => (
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
            {isTh ? 'ช่องทางชำระเงิน' : 'Payment Method'}
          </label>
          <Select
            id="tx-method"
            name="paymentMethod"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          >
            <option value="cash">{isTh ? 'เงินสด / ตู้เหรียญ' : 'Cash / Coin Box'}</option>
            <option value="qr_transfer">{isTh ? 'พร้อมเพย์ / QR' : 'PromptPay / QR'}</option>
            <option value="bank_transfer">{isTh ? 'โอนผ่านธนาคาร' : 'Bank Transfer'}</option>
            <option value="card">{isTh ? 'บัตรเครดิต/เดบิต' : 'Card'}</option>
            <option value="other">{t.finance.categories.other}</option>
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
            {isTh ? 'เชื่อมโยงใบแจ้งซ่อม (ไม่บังคับ)' : 'Related Ticket (Optional)'}
          </label>
          <Select
            id="tx-ticket"
            name="relatedTicketId"
            value={relatedTicketId}
            onChange={(e) => setRelatedTicketId(e.target.value)}
          >
            <option value="">{isTh ? 'ไม่ระบุ' : 'None'}</option>
            {tickets.map((ticket) => (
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
            <p className="mt-1 text-caption font-semibold text-success">
              {isTh ? 'แนบรูปใบเสร็จแล้ว ✓' : 'Receipt attached ✓'}
            </p>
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
            placeholder={
              isTh
                ? 'เช่น เก็บเหรียญตู้ซัก #1-#6 ประจำสัปดาห์'
                : 'Weekly coin collection box #1-#6'
            }
          />
        </div>

        <div className="flex items-end">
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
