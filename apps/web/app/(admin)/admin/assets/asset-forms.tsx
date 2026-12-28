'use client';

import {
  AlertTriangle,
  Boxes,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Asset, AssetCategory } from '@laundro/mod-asset';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { formatDate } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { getAssetStatusMeta } from '@/lib/status';
import {
  createAssetAction,
  deleteAssetAction,
  regenerateAssetQrAction,
  updateAssetAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

function formatDateInput(value: Date | null): string {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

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
  icon: typeof Boxes;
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

function useCategoryLabels(): Record<AssetCategory, string> {
  const { t } = useI18n();
  return {
    washer: t.assets.categories.washer,
    dryer: t.assets.categories.dryer,
    coin_changer: t.assets.categories.coin_changer,
    vending: t.assets.categories.vending,
    cctv: t.assets.categories.cctv,
    other: t.assets.categories.other,
  };
}

function AssetDangerZone({ asset }: { asset: Asset }) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [qrPending, setQrPending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  const handleRegenerateQr = async () => {
    setQrPending(true);
    try {
      const res = await regenerateAssetQrAction({
        assetId: asset.id,
        branchId: asset.branchId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ??
            (isTh
              ? 'สร้าง QR เครื่องใหม่เรียบร้อยแล้ว กรุณาพิมพ์สติกเกอร์ใหม่'
              : 'Machine QR token regenerated. Please print and replace the sticker.')
        );
      }
    } catch {
      toast.error(
        isTh ? 'ไม่สามารถสร้าง QR เครื่องใหม่ได้' : 'Failed to regenerate machine QR token.'
      );
    } finally {
      setQrPending(false);
    }
  };

  const handleDelete = async () => {
    setDeletePending(true);
    try {
      const res = await deleteAssetAction({
        assetId: asset.id,
        branchId: asset.branchId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ??
            (isTh ? `ลบเครื่อง ${asset.code} เรียบร้อยแล้ว` : `Asset ${asset.code} deleted.`)
        );
      }
    } catch {
      toast.error(isTh ? 'ไม่สามารถลบเครื่องได้ กรุณาลองอีกครั้ง' : 'Failed to delete asset.');
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <FormSection icon={AlertTriangle} title={t.assets.sectionDanger}>
      <p className="text-caption text-muted-foreground">{t.assets.dangerHint}</p>

      <div className="flex flex-wrap gap-2">
        <ConfirmDialog
          destructive
          title={
            isTh
              ? `สร้าง QR ใหม่สำหรับเครื่อง ${asset.code} ใช่หรือไม่?`
              : `Regenerate QR for machine ${asset.code}?`
          }
          description={
            isTh
              ? 'สติกเกอร์ QR ที่ติดบนเครื่องเดิมจะใช้งานไม่ได้ทันที ต้องพิมพ์สติกเกอร์ใหม่ไปติดแทน'
              : 'Printed QR stickers currently attached to this machine will stop working immediately. You will need to print and replace them.'
          }
          confirmLabel={t.assets.regenerateQr}
          cancelLabel={t.common.cancel}
          pending={qrPending}
          onConfirm={handleRegenerateQr}
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={qrPending || deletePending}
              aria-busy={qrPending}
            >
              {qrPending ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <QrCode className="size-4" strokeWidth={2} aria-hidden />
              )}
              {qrPending ? t.common.pleaseWait : t.assets.regenerateQr}
            </Button>
          }
        />

        <ConfirmDialog
          destructive
          title={isTh ? `ลบเครื่อง ${asset.code} ใช่หรือไม่?` : `Delete asset ${asset.code}?`}
          description={
            isTh
              ? 'การลบเครื่องออกจากทะเบียนจะไม่สามารถย้อนกลับได้ และ QR เดิมของเครื่องนี้จะใช้งานไม่ได้'
              : 'Deleting this machine cannot be undone and its existing QR code will stop working.'
          }
          confirmLabel={isTh ? 'ลบเครื่องนี้' : 'Delete Asset'}
          cancelLabel={t.common.cancel}
          pending={deletePending}
          onConfirm={handleDelete}
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deletePending || qrPending}
              aria-busy={deletePending}
              className="border-error/30 text-error hover:bg-error-soft hover:text-error"
            >
              {deletePending ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
              ) : (
                <Trash2 className="size-4" strokeWidth={2} aria-hidden />
              )}
              {deletePending ? t.common.pleaseWait : t.common.delete}
            </Button>
          }
        />
      </div>
    </FormSection>
  );
}

function AssetFormDialog({
  asset,
  branches,
  defaultBranchId,
  trigger,
}: {
  /** Omit to register a new asset. */
  asset?: Asset;
  branches: Branch[];
  defaultBranchId?: string;
  trigger: React.ReactNode;
}) {
  const { t } = useI18n();
  const isEdit = Boolean(asset);
  const categoryLabels = useCategoryLabels();

  const [open, setOpen] = useState(false);
  const [state, dispatch, isPending] = useActionState(
    isEdit ? updateAssetAction : createAssetAction,
    INITIAL_STATE
  );

  const fallbackBranchId = defaultBranchId ?? branches[0]?.id ?? '';

  const [branchId, setBranchId] = useState(fallbackBranchId);
  const [code, setCode] = useState(asset?.code ?? '');
  const [name, setName] = useState(asset?.name ?? '');
  const [category, setCategory] = useState<AssetCategory>(asset?.category ?? 'washer');
  const [status, setStatus] = useState<string>(asset?.status ?? 'active');
  const [brand, setBrand] = useState(asset?.brand ?? '');
  const [model, setModel] = useState(asset?.model ?? '');
  const [serialNo, setSerialNo] = useState(asset?.serialNo ?? '');
  const [warrantyUntil, setWarrantyUntil] = useState(
    asset ? formatDateInput(asset.warrantyUntil) : ''
  );
  const [vendorContact, setVendorContact] = useState(asset?.vendorContact ?? '');

  const handledStateRef = useRef<ActionState | null>(null);
  const idPrefix = isEdit ? `asset-${asset?.id}` : 'asset-new';

  useEffect(() => {
    if (!isEdit) setBranchId(fallbackBranchId);
  }, [isEdit, fallbackBranchId]);

  const resetForm = useCallback(() => {
    setBranchId(fallbackBranchId);
    setCode(asset?.code ?? '');
    setName(asset?.name ?? '');
    setCategory(asset?.category ?? 'washer');
    setStatus(asset?.status ?? 'active');
    setBrand(asset?.brand ?? '');
    setModel(asset?.model ?? '');
    setSerialNo(asset?.serialNo ?? '');
    setWarrantyUntil(asset ? formatDateInput(asset.warrantyUntil) : '');
    setVendorContact(asset?.vendorContact ?? '');
  }, [asset, fallbackBranchId]);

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
    if (!nextOpen && isPending) return;
    if (!nextOpen) resetForm();
    setOpen(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl" closeLabel={t.common.cancel}>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t.assets.editAssetTitle : t.assets.addAssetTitle}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? t.assets.editAssetDialogDesc : t.assets.addAssetDialogDesc}
          </DialogDescription>
        </DialogHeader>

        <form action={dispatch} className="contents">
          {isEdit && asset && <input type="hidden" name="assetId" value={asset.id} />}

          <DialogBody className="space-y-7">
            <FormSection icon={Boxes} title={t.assets.sectionIdentity}>
              {!isEdit && (
                <div>
                  <FieldLabel htmlFor={`${idPrefix}-branch`}>{t.common.branch} *</FieldLabel>
                  <Select name="branchId" required value={branchId} onValueChange={setBranchId}>
                    <SelectTrigger id={`${idPrefix}-branch`}>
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
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${idPrefix}-code`}>{t.assets.code} *</FieldLabel>
                  <Input
                    id={`${idPrefix}-code`}
                    name="code"
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={t.assets.codePlaceholder}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-name`}>{t.assets.name} *</FieldLabel>
                  <Input
                    id={`${idPrefix}-name`}
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.assets.namePlaceholder}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-category`}>{t.assets.category} *</FieldLabel>
                  <Select
                    name="category"
                    value={category}
                    onValueChange={(value) => setCategory(value as AssetCategory)}
                  >
                    <SelectTrigger id={`${idPrefix}-category`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(categoryLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-status`}>{t.common.status}</FieldLabel>
                  <Select name="status" value={status} onValueChange={setStatus}>
                    <SelectTrigger id={`${idPrefix}-status`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">{t.assets.statuses.active}</SelectItem>
                      <SelectItem value="maintenance">{t.assets.statuses.under_repair}</SelectItem>
                      <SelectItem value="retired">{t.assets.statuses.retired}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </FormSection>

            <FormSection icon={Wrench} title={t.assets.sectionSpec}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${idPrefix}-brand`}>{t.assets.brand}</FieldLabel>
                  <Input
                    id={`${idPrefix}-brand`}
                    name="brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Speed Queen"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-model`}>{t.assets.model}</FieldLabel>
                  <Input
                    id={`${idPrefix}-model`}
                    name="model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="SFNNCASP"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-serial`}>{t.assets.serialNo}</FieldLabel>
                  <Input
                    id={`${idPrefix}-serial`}
                    name="serialNo"
                    type="text"
                    value={serialNo}
                    onChange={(e) => setSerialNo(e.target.value)}
                    placeholder="SN-2026-001"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor={`${idPrefix}-warranty`}>
                    {t.assets.warrantyUntil}
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-warranty`}
                    name="warrantyUntil"
                    type="date"
                    value={warrantyUntil}
                    onChange={(e) => setWarrantyUntil(e.target.value)}
                  />
                </div>

                <div className="sm:col-span-2">
                  <FieldLabel htmlFor={`${idPrefix}-vendor`}>
                    {t.assets.vendorContact}
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-vendor`}
                    name="vendorContact"
                    type="text"
                    value={vendorContact}
                    onChange={(e) => setVendorContact(e.target.value)}
                    placeholder="08x-xxx-1234"
                  />
                </div>
              </div>
            </FormSection>

            {isEdit && asset && <AssetDangerZone asset={asset} />}

            {state.error && <Alert tone="error">{state.error}</Alert>}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending} aria-busy={isPending}>
              {isPending && (
                <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
              )}
              {isPending
                ? t.common.saving
                : isEdit
                  ? t.branches.saveChanges
                  : t.assets.addAssetButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddAssetButton({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const { t } = useI18n();
  return (
    <AssetFormDialog
      branches={branches}
      defaultBranchId={defaultBranchId}
      trigger={
        <Button>
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.assets.addAssetButton}
        </Button>
      }
    />
  );
}

export function AddFirstAssetButton({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const { t } = useI18n();
  return (
    <AssetFormDialog
      branches={branches}
      defaultBranchId={defaultBranchId}
      trigger={
        <Button className="mt-4">
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.assets.addFirstAsset}
        </Button>
      }
    />
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-right text-foreground">{children}</dd>
    </div>
  );
}

export function AssetCard({
  asset,
  branchName,
  branches,
  canEdit = true,
}: {
  asset: Asset;
  branchName: string;
  branches: Branch[];
  canEdit?: boolean;
}) {
  const { locale, t } = useI18n();
  const categoryLabels = useCategoryLabels();

  const warrantyExpired =
    asset.warrantyUntil !== null && new Date(asset.warrantyUntil).getTime() < Date.now();

  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-md bg-muted px-2.5 py-0.5 font-mono text-caption font-semibold text-foreground">
          {asset.code}
        </span>
        <StatusBadge status={getAssetStatusMeta(asset.status, locale)} />
      </div>

      <h3 className="mt-2.5 text-section text-foreground">{asset.name}</h3>
      <p className="mt-0.5 text-caption text-muted-foreground">
        {categoryLabels[asset.category]} · {branchName}
      </p>

      <dl className="mt-3 flex-1 space-y-1 text-caption">
        {(asset.brand || asset.model) && (
          <MetaRow label={t.assets.model}>
            {[asset.brand, asset.model].filter(Boolean).join(' ')}
          </MetaRow>
        )}
        {asset.serialNo && <MetaRow label="S/N">{asset.serialNo}</MetaRow>}
        {asset.warrantyUntil && (
          <MetaRow label={t.assets.warrantyUntil}>
            <span className={warrantyExpired ? 'text-error' : undefined}>
              {formatDate(asset.warrantyUntil, locale)}
              {warrantyExpired ? ` · ${t.assets.warrantyExpired}` : ''}
            </span>
          </MetaRow>
        )}
        {asset.vendorContact && (
          <MetaRow label={t.assets.vendorContact}>{asset.vendorContact}</MetaRow>
        )}
      </dl>

      {canEdit && (
        <div className="mt-4 border-t border-border pt-3">
          <AssetFormDialog
            asset={asset}
            branches={branches}
            trigger={
              <Button variant="outline" size="sm" className="w-full">
                <Pencil className="size-4" strokeWidth={2} aria-hidden />
                {t.common.edit}
              </Button>
            }
          />
        </div>
      )}
    </Card>
  );
}
