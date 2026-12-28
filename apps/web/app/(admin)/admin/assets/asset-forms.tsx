'use client';

import { Loader2, Pencil, QrCode, Trash2, X } from 'lucide-react';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { Asset, AssetCategory } from '@laundro/mod-asset';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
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

export function CreateAssetForm({
  branches,
  defaultBranchId,
}: {
  branches: Branch[];
  defaultBranchId?: string;
}) {
  const { locale, t } = useI18n();
  const [state, dispatch, isPending] = useActionState(createAssetAction, INITIAL_STATE);

  const [branchId, setBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('washer');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialNo, setSerialNo] = useState('');
  const [warrantyUntil, setWarrantyUntil] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [status, setStatus] = useState('active');

  useEffect(() => {
    if (defaultBranchId) {
      setBranchId(defaultBranchId);
    }
  }, [defaultBranchId]);

  useEffect(() => {
    if (state.success) {
      setCode('');
      setName('');
      setCategory('washer');
      setBrand('');
      setModel('');
      setSerialNo('');
      setWarrantyUntil('');
      setVendorContact('');
      setStatus('active');
      toast.success(state.success);
    }
  }, [state]);

  const categoryLabels: Record<AssetCategory, string> = {
    washer: t.assets.categories.washer,
    dryer: t.assets.categories.dryer,
    coin_changer: t.assets.categories.coin_changer,
    vending: locale === 'th' ? 'ตู้กดน้ำยา/สินค้า' : 'Vending',
    cctv: 'CCTV',
    other: t.assets.categories.other,
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.assets.addAssetTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.assets.subtitle}</p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}
      {state.success && (
        <Alert tone="success" className="mt-4">
          {state.success}
        </Alert>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="asset-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.branch} *
          </label>
          <Select
            id="asset-branch"
            name="branchId"
            required
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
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
            htmlFor="asset-code"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.code} *
          </label>
          <Input
            id="asset-code"
            name="code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="W-01"
          />
        </div>

        <div>
          <label
            htmlFor="asset-name"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.name} *
          </label>
          <Input
            id="asset-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Washer 14kg #1"
          />
        </div>

        <div>
          <label
            htmlFor="asset-category"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.category} *
          </label>
          <Select
            id="asset-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as AssetCategory)}
          >
            {Object.entries(categoryLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="asset-brand"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.brand}
          </label>
          <Input
            id="asset-brand"
            name="brand"
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Speed Queen"
          />
        </div>

        <div>
          <label
            htmlFor="asset-model"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.model}
          </label>
          <Input
            id="asset-model"
            name="model"
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="SFNNCASP"
          />
        </div>

        <div>
          <label
            htmlFor="asset-serial"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.serialNo}
          </label>
          <Input
            id="asset-serial"
            name="serialNo"
            type="text"
            value={serialNo}
            onChange={(e) => setSerialNo(e.target.value)}
            placeholder="SN-2026-001"
          />
        </div>

        <div>
          <label
            htmlFor="asset-warranty"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.warrantyUntil}
          </label>
          <Input
            id="asset-warranty"
            name="warrantyUntil"
            type="date"
            value={warrantyUntil}
            onChange={(e) => setWarrantyUntil(e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="asset-vendor"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.vendorContact}
          </label>
          <Input
            id="asset-vendor"
            name="vendorContact"
            type="text"
            value={vendorContact}
            onChange={(e) => setVendorContact(e.target.value)}
            placeholder="08x-xxx-1234"
          />
        </div>

        <div>
          <label
            htmlFor="asset-status"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.common.status}
          </label>
          <Select
            id="asset-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="active">{t.assets.statuses.active}</option>
            <option value="maintenance">{t.assets.statuses.under_repair}</option>
            <option value="retired">{t.assets.statuses.retired}</option>
          </Select>
        </div>

        <div className="flex items-end">
          <Button
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="w-full"
          >
            {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
            {isPending ? t.common.saving : t.assets.addAssetButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function AssetCard({
  asset,
  branchName,
}: {
  asset: Asset;
  branchName: string;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [editing, setEditing] = useState(false);
  const [state, dispatch, isPending] = useActionState(updateAssetAction, INITIAL_STATE);
  const [qrPending, startQrTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();

  const [code, setCode] = useState(asset.code);
  const [name, setName] = useState(asset.name);
  const [category, setCategory] = useState<AssetCategory>(asset.category);
  const [status, setStatus] = useState<string>(asset.status);
  const [brand, setBrand] = useState(asset.brand ?? '');
  const [model, setModel] = useState(asset.model ?? '');
  const [serialNo, setSerialNo] = useState(asset.serialNo ?? '');
  const [warrantyUntil, setWarrantyUntil] = useState(formatDateInput(asset.warrantyUntil));
  const [vendorContact, setVendorContact] = useState(asset.vendorContact ?? '');

  const syncFieldsFromAsset = () => {
    setCode(asset.code);
    setName(asset.name);
    setCategory(asset.category);
    setStatus(asset.status);
    setBrand(asset.brand ?? '');
    setModel(asset.model ?? '');
    setSerialNo(asset.serialNo ?? '');
    setWarrantyUntil(formatDateInput(asset.warrantyUntil));
    setVendorContact(asset.vendorContact ?? '');
  };

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      setEditing(false);
    }
  }, [state]);

  const categoryLabels: Record<AssetCategory, string> = {
    washer: t.assets.categories.washer,
    dryer: t.assets.categories.dryer,
    coin_changer: t.assets.categories.coin_changer,
    vending: isTh ? 'ตู้กดน้ำยา/สินค้า' : 'Vending',
    cctv: 'CCTV',
    other: t.assets.categories.other,
  };

  const handleRegenerateQr = () => {
    startQrTransition(async () => {
      try {
        const res = await regenerateAssetQrAction({
          assetId: asset.id,
          branchId: asset.branchId,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            isTh
              ? 'สร้าง QR เครื่องใหม่เรียบร้อยแล้ว กรุณาพิมพ์สติกเกอร์ใหม่'
              : 'Machine QR token regenerated. Please print and replace the sticker.'
          );
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถสร้าง QR เครื่องใหม่ได้' : 'Failed to regenerate machine QR token.'
        );
      }
    });
  };

  const handleDelete = () => {
    startDeleteTransition(async () => {
      try {
        const res = await deleteAssetAction({
          assetId: asset.id,
          branchId: asset.branchId,
        });
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            isTh ? `ลบเครื่อง ${asset.code} เรียบร้อยแล้ว` : `Asset ${asset.code} deleted.`
          );
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถลบเครื่องได้ กรุณาลองอีกครั้ง' : 'Failed to delete asset.'
        );
      }
    });
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-muted px-2.5 py-0.5 font-mono text-caption font-semibold text-foreground">
              {asset.code}
            </span>
            <h3 className="text-section text-foreground">{asset.name}</h3>
            <StatusBadge status={getAssetStatusMeta(asset.status, locale)} />
          </div>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
            <span>
              {t.common.branch}: {branchName}
            </span>
            <span>
              {t.assets.category}: {categoryLabels[asset.category]}
            </span>
            {(asset.brand || asset.model) && (
              <span>
                {t.assets.model}: {[asset.brand, asset.model].filter(Boolean).join(' ')}
              </span>
            )}
            {asset.serialNo && <span>S/N: {asset.serialNo}</span>}
            {asset.warrantyUntil && (
              <span>
                {t.assets.warrantyUntil}: {formatDate(asset.warrantyUntil, locale)}
              </span>
            )}
            {asset.vendorContact && (
              <span>
                {t.assets.vendorContact}: {asset.vendorContact}
              </span>
            )}
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            syncFieldsFromAsset();
            setEditing((v) => !v);
          }}
        >
          {editing ? (
            <>
              <X className="size-4" strokeWidth={2} aria-hidden />
              {t.common.cancel}
            </>
          ) : (
            <>
              <Pencil className="size-4" strokeWidth={2} aria-hidden />
              {t.common.edit}
            </>
          )}
        </Button>
      </div>

      {editing && (
        <div className="mt-5 border-t border-border pt-5">
          {state.error && (
            <Alert tone="error" className="mb-4">
              {state.error}
            </Alert>
          )}
          {state.success && (
            <Alert tone="success" className="mb-4">
              {state.success}
            </Alert>
          )}

          <form action={dispatch} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="assetId" value={asset.id} />

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.code}
              </label>
              <Input
                name="code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.name}
              </label>
              <Input
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.category}
              </label>
              <Select
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
              >
                {Object.entries(categoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.common.status}
              </label>
              <Select
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="active">{t.assets.statuses.active}</option>
                <option value="maintenance">{t.assets.statuses.under_repair}</option>
                <option value="retired">{t.assets.statuses.retired}</option>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.brand}
              </label>
              <Input
                name="brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.model}
              </label>
              <Input
                name="model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.serialNo}
              </label>
              <Input
                name="serialNo"
                type="text"
                value={serialNo}
                onChange={(e) => setSerialNo(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.warrantyUntil}
              </label>
              <Input
                name="warrantyUntil"
                type="date"
                value={warrantyUntil}
                onChange={(e) => setWarrantyUntil(e.target.value)}
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.vendorContact}
              </label>
              <Input
                name="vendorContact"
                type="text"
                value={vendorContact}
                onChange={(e) => setVendorContact(e.target.value)}
              />
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={isPending}
                aria-busy={isPending}
                className="w-full"
              >
                {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
                {isPending ? t.common.saving : t.branches.saveChanges}
              </Button>
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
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
              confirmLabel={isTh ? 'สร้าง QR เครื่องใหม่' : 'Regenerate QR Token'}
              cancelLabel={t.common.cancel}
              onConfirm={handleRegenerateQr}
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={qrPending || deletePending}
                  aria-busy={qrPending}
                >
                  {qrPending ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
                  ) : (
                    <QrCode className="size-4" strokeWidth={2} aria-hidden />
                  )}
                  {qrPending
                    ? t.common.pleaseWait
                    : isTh
                      ? 'สร้าง QR เครื่องใหม่'
                      : 'Regenerate QR Token'}
                </Button>
              }
            />

            <ConfirmDialog
              destructive
              title={
                isTh ? `ลบเครื่อง ${asset.code} ใช่หรือไม่?` : `Delete asset ${asset.code}?`
              }
              description={
                isTh
                  ? 'การลบเครื่องออกจากทะเบียนจะไม่สามารถย้อนกลับได้ และ QR เดิมของเครื่องนี้จะใช้งานไม่ได้'
                  : 'Deleting this machine cannot be undone and its existing QR code will stop working.'
              }
              confirmLabel={isTh ? 'ลบเครื่องนี้' : 'Delete Asset'}
              cancelLabel={t.common.cancel}
              onConfirm={handleDelete}
              trigger={
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={deletePending || qrPending}
                  aria-busy={deletePending}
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
        </div>
      )}
    </Card>
  );
}
