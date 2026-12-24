'use client';

import { Loader2, Pencil, Printer, QrCode, WashingMachine, X } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import { getBranchActiveMeta } from '@/lib/status';
import {
  createBranchAction,
  createOrganizationAction,
  regenerateBranchQrAction,
  updateBranchAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

export function CreateOrganizationForm({
  defaultDisplayName,
  defaultPhone,
}: {
  defaultDisplayName?: string;
  defaultPhone?: string;
}) {
  const { t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createOrganizationAction,
    INITIAL_STATE
  );

  return (
    <Card className="mx-auto max-w-lg">
      <p className="text-caption font-semibold text-primary-strong">
        {t.common.ownerConsole}
      </p>
      <h1 className="mt-1 text-title text-foreground">{t.branches.orgSetupTitle}</h1>
      <p className="mt-1 text-supporting text-muted-foreground">
        {t.branches.orgSetupSubtitle}
      </p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}

      <form action={dispatch} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="org-name"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.orgNameLabel}
          </label>
          <Input
            id="org-name"
            name="name"
            type="text"
            required
            placeholder={t.branches.orgNamePlaceholder}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="owner-name"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {t.auth.fullName}
            </label>
            <Input
              id="owner-name"
              name="ownerDisplayName"
              type="text"
              required
              defaultValue={defaultDisplayName ?? ''}
              placeholder="Somchai Jaidee"
            />
          </div>
          <div>
            <label
              htmlFor="owner-phone"
              className="mb-1.5 block text-supporting font-semibold text-foreground"
            >
              {t.auth.phone}
            </label>
            <Input
              id="owner-phone"
              name="ownerPhone"
              type="tel"
              required
              defaultValue={defaultPhone ?? ''}
              placeholder="0812345678"
            />
          </div>
        </div>

        <Button type="submit" size="lg" aria-busy={isPending} className="w-full">
          {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
          {isPending ? t.common.saving : t.branches.createOrgButton}
        </Button>
      </form>
    </Card>
  );
}

export function CreateBranchForm() {
  const { t } = useI18n();
  const [state, dispatch, isPending] = useActionState(createBranchAction, INITIAL_STATE);

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.branches.addBranchTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">{t.branches.subtitle}</p>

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

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="branch-name"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.branchName} *
          </label>
          <Input id="branch-name" name="name" type="text" required placeholder="Sukhumvit 71" />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="branch-address"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.address}
          </label>
          <Input
            id="branch-address"
            name="address"
            type="text"
            placeholder="123 Pridi Banomyong, Watthana, Bangkok"
          />
        </div>

        <div>
          <label
            htmlFor="branch-lat"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.latitude} *
          </label>
          <Input
            id="branch-lat"
            name="lat"
            type="number"
            step="0.0000001"
            min="-90"
            max="90"
            required
            placeholder="13.7367170"
          />
        </div>

        <div>
          <label
            htmlFor="branch-lng"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.longitude} *
          </label>
          <Input
            id="branch-lng"
            name="lng"
            type="number"
            step="0.0000001"
            min="-180"
            max="180"
            required
            placeholder="100.5231860"
          />
        </div>

        <div>
          <label
            htmlFor="branch-radius"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.radiusMeters} *
          </label>
          <Input
            id="branch-radius"
            name="checkinRadiusMeters"
            type="number"
            min={10}
            max={5000}
            defaultValue={100}
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="branch-telegram"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.branches.telegramChatId}
          </label>
          <Input
            id="branch-telegram"
            name="telegramChatId"
            type="text"
            placeholder="-1001234567890"
          />
        </div>

        <div className="flex items-end">
          <Button type="submit" aria-busy={isPending} className="w-full">
            {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
            {isPending ? t.common.saving : t.branches.addBranchButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function BranchCard({ branch }: { branch: Branch }) {
  const { locale, t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [state, dispatch, isPending] = useActionState(updateBranchAction, INITIAL_STATE);

  const activeLabel = locale === 'th' ? 'เปิดใช้งาน' : 'Active';
  const inactiveLabel = locale === 'th' ? 'ปิดชั่วคราว' : 'Inactive';

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-section text-foreground">{branch.name}</h3>
            <StatusBadge status={getBranchActiveMeta(branch.isActive, locale)} />
          </div>
          {branch.address && (
            <p className="mt-1 text-supporting text-muted-foreground">{branch.address}</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-caption tabular-nums text-muted-foreground">
            <span>
              GPS:{' '}
              <strong className="font-semibold text-foreground">
                {branch.lat}, {branch.lng}
              </strong>
            </span>
            <span>
              {t.branches.radiusMeters}:{' '}
              <strong className="font-semibold text-foreground">
                {branch.checkinRadiusMeters} m
              </strong>
            </span>
            <span>
              QR:{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-caption text-foreground">
                {branch.checkinQrToken.slice(0, 8)}...
              </code>
            </span>
            {branch.telegramChatId && (
              <span>
                <span translate="no">Telegram</span>:{' '}
                <strong className="font-semibold text-foreground">
                  {branch.telegramChatId}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/assets?branchId=${branch.id}`}
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <WashingMachine className="size-4" strokeWidth={2} aria-hidden />
            {t.branches.viewAssets}
          </Link>
          <Link
            href={`/admin/branches/${branch.id}/qr-print`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <Printer className="size-4" strokeWidth={2} aria-hidden />
            {t.branches.printQrSheet}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing((v) => !v)}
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

          <form action={dispatch} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <input type="hidden" name="branchId" value={branch.id} />

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.branchName}
              </label>
              <Input name="name" type="text" required defaultValue={branch.name} />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.address}
              </label>
              <Input name="address" type="text" defaultValue={branch.address ?? ''} />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.latitude}
              </label>
              <Input
                name="lat"
                type="number"
                step="0.0000001"
                required
                defaultValue={branch.lat}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.longitude}
              </label>
              <Input
                name="lng"
                type="number"
                step="0.0000001"
                required
                defaultValue={branch.lng}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.radiusMeters}
              </label>
              <Input
                name="checkinRadiusMeters"
                type="number"
                min={10}
                max={5000}
                required
                defaultValue={branch.checkinRadiusMeters}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.telegramChatId}
              </label>
              <Input
                name="telegramChatId"
                type="text"
                defaultValue={branch.telegramChatId ?? ''}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.common.status}
              </label>
              <Select name="isActive" defaultValue={branch.isActive ? 'true' : 'false'}>
                <option value="true">{activeLabel}</option>
                <option value="false">{inactiveLabel}</option>
              </Select>
            </div>

            <div className="flex items-end">
              <Button type="submit" aria-busy={isPending} className="w-full">
                {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
                {isPending ? t.common.saving : t.branches.saveChanges}
              </Button>
            </div>
          </form>

          <form action={regenerateBranchQrAction} className="mt-4 flex justify-end">
            <input type="hidden" name="branchId" value={branch.id} />
            <Button type="submit" variant="ghost" size="sm">
              <QrCode className="size-4" strokeWidth={2} aria-hidden />
              {t.branches.regenerateQr}
            </Button>
          </form>
        </div>
      )}
    </Card>
  );
}
