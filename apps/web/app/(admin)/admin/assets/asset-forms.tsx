'use client';

import { Loader2, Pencil, QrCode, Trash2, X } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';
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
            defaultValue={defaultBranchId ?? branches[0]?.id ?? ''}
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
          <Input id="asset-code" name="code" type="text" required placeholder="W-01" />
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
          <Select id="asset-category" name="category" defaultValue="washer">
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
          <Input id="asset-brand" name="brand" type="text" placeholder="Speed Queen" />
        </div>

        <div>
          <label
            htmlFor="asset-model"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.model}
          </label>
          <Input id="asset-model" name="model" type="text" placeholder="SFNNCASP" />
        </div>

        <div>
          <label
            htmlFor="asset-serial"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.serialNo}
          </label>
          <Input id="asset-serial" name="serialNo" type="text" placeholder="SN-2026-001" />
        </div>

        <div>
          <label
            htmlFor="asset-warranty"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.assets.warrantyUntil}
          </label>
          <Input id="asset-warranty" name="warrantyUntil" type="date" />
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
          <Select id="asset-status" name="status" defaultValue="active">
            <option value="active">{t.assets.statuses.active}</option>
            <option value="maintenance">{t.assets.statuses.under_repair}</option>
            <option value="retired">{t.assets.statuses.retired}</option>
          </Select>
        </div>

        <div className="flex items-end">
          <Button type="submit" aria-busy={isPending} className="w-full">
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
  const deleteFormRef = useRef<HTMLFormElement>(null);

  const categoryLabels: Record<AssetCategory, string> = {
    washer: t.assets.categories.washer,
    dryer: t.assets.categories.dryer,
    coin_changer: t.assets.categories.coin_changer,
    vending: isTh ? 'ตู้กดน้ำยา/สินค้า' : 'Vending',
    cctv: 'CCTV',
    other: t.assets.categories.other,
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

        <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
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
              <Input name="code" type="text" required defaultValue={asset.code} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.name}
              </label>
              <Input name="name" type="text" required defaultValue={asset.name} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.category}
              </label>
              <Select name="category" defaultValue={asset.category}>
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
              <Select name="status" defaultValue={asset.status}>
                <option value="active">{t.assets.statuses.active}</option>
                <option value="maintenance">{t.assets.statuses.under_repair}</option>
                <option value="retired">{t.assets.statuses.retired}</option>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.brand}
              </label>
              <Input name="brand" type="text" defaultValue={asset.brand ?? ''} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.model}
              </label>
              <Input name="model" type="text" defaultValue={asset.model ?? ''} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.serialNo}
              </label>
              <Input name="serialNo" type="text" defaultValue={asset.serialNo ?? ''} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.warrantyUntil}
              </label>
              <Input
                name="warrantyUntil"
                type="date"
                defaultValue={formatDateInput(asset.warrantyUntil)}
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.assets.vendorContact}
              </label>
              <Input
                name="vendorContact"
                type="text"
                defaultValue={asset.vendorContact ?? ''}
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" aria-busy={isPending} className="w-full">
                {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
                {isPending ? t.common.saving : t.branches.saveChanges}
              </Button>
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <form action={regenerateAssetQrAction}>
              <input type="hidden" name="assetId" value={asset.id} />
              <input type="hidden" name="branchId" value={asset.branchId} />
              <Button type="submit" variant="ghost" size="sm">
                <QrCode className="size-4" strokeWidth={2} aria-hidden />
                {isTh ? 'สร้าง QR เครื่องใหม่' : 'Regenerate QR Token'}
              </Button>
            </form>

            <form ref={deleteFormRef} action={deleteAssetAction}>
              <input type="hidden" name="assetId" value={asset.id} />
              <input type="hidden" name="branchId" value={asset.branchId} />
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
                onConfirm={() => deleteFormRef.current?.requestSubmit()}
                trigger={
                  <Button type="button" variant="destructive" size="sm">
                    <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                    {t.common.delete}
                  </Button>
                }
              />
            </form>
          </div>
        </div>
      )}
    </Card>
  );
}
