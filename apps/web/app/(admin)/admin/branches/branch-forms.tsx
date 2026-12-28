'use client';

import { Loader2, Pencil, Printer, QrCode, WashingMachine, X } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
  const [orgName, setOrgName] = useState('');
  const [ownerDisplayName, setOwnerDisplayName] = useState(defaultDisplayName ?? '');
  const [ownerPhone, setOwnerPhone] = useState(defaultPhone ?? '');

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
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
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
              value={ownerDisplayName}
              onChange={(e) => setOwnerDisplayName(e.target.value)}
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
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="0812345678"
            />
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          aria-busy={isPending}
          className="w-full"
        >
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
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [checkinRadiusMeters, setCheckinRadiusMeters] = useState('100');
  const [telegramChatId, setTelegramChatId] = useState('');

  useEffect(() => {
    if (state.success) {
      setName('');
      setAddress('');
      setLat('');
      setLng('');
      setCheckinRadiusMeters('100');
      setTelegramChatId('');
      toast.success(state.success);
    }
  }, [state]);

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
          <Input
            id="branch-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sukhumvit 71"
          />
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
            value={address}
            onChange={(e) => setAddress(e.target.value)}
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
            value={lat}
            onChange={(e) => setLat(e.target.value)}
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
            value={lng}
            onChange={(e) => setLng(e.target.value)}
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
            value={checkinRadiusMeters}
            onChange={(e) => setCheckinRadiusMeters(e.target.value)}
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
            value={telegramChatId}
            onChange={(e) => setTelegramChatId(e.target.value)}
            placeholder="-1001234567890"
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
            {isPending ? t.common.saving : t.branches.addBranchButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function BranchCard({ branch }: { branch: Branch }) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [editing, setEditing] = useState(false);
  const [state, dispatch, isPending] = useActionState(updateBranchAction, INITIAL_STATE);
  const [qrPending, startQrTransition] = useTransition();

  const [name, setName] = useState(branch.name);
  const [address, setAddress] = useState(branch.address ?? '');
  const [lat, setLat] = useState(branch.lat);
  const [lng, setLng] = useState(branch.lng);
  const [checkinRadiusMeters, setCheckinRadiusMeters] = useState(
    String(branch.checkinRadiusMeters)
  );
  const [telegramChatId, setTelegramChatId] = useState(branch.telegramChatId ?? '');
  const [isActive, setIsActive] = useState(branch.isActive ? 'true' : 'false');

  const syncFieldsFromBranch = () => {
    setName(branch.name);
    setAddress(branch.address ?? '');
    setLat(branch.lat);
    setLng(branch.lng);
    setCheckinRadiusMeters(String(branch.checkinRadiusMeters));
    setTelegramChatId(branch.telegramChatId ?? '');
    setIsActive(branch.isActive ? 'true' : 'false');
  };

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
      setEditing(false);
    }
  }, [state]);

  const activeLabel = isTh ? 'เปิดใช้งาน' : 'Active';
  const inactiveLabel = isTh ? 'ปิดชั่วคราว' : 'Inactive';

  const handleRegenerateQr = () => {
    startQrTransition(async () => {
      try {
        const res = await regenerateBranchQrAction(branch.id);
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success(
            isTh
              ? 'สร้างรหัส QR เช็กอินใหม่เรียบร้อยแล้ว กรุณาพิมพ์แผ่น QR ใหม่'
              : 'Branch check-in QR regenerated. Please print the new QR sheet.'
          );
        }
      } catch {
        toast.error(
          isTh ? 'ไม่สามารถสร้าง QR ใหม่ได้ กรุณาลองอีกครั้ง' : 'Failed to regenerate QR code.'
        );
      }
    });
  };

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
            onClick={() => {
              if (editing) {
                syncFieldsFromBranch();
              } else {
                syncFieldsFromBranch();
              }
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
              <Input
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.address}
              </label>
              <Input
                name="address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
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
                value={lat}
                onChange={(e) => setLat(e.target.value)}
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
                value={lng}
                onChange={(e) => setLng(e.target.value)}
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
                value={checkinRadiusMeters}
                onChange={(e) => setCheckinRadiusMeters(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.branches.telegramChatId}
              </label>
              <Input
                name="telegramChatId"
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-supporting font-semibold text-foreground">
                {t.common.status}
              </label>
              <Select
                name="isActive"
                value={isActive}
                onChange={(e) => setIsActive(e.target.value)}
              >
                <option value="true">{activeLabel}</option>
                <option value="false">{inactiveLabel}</option>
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
                {isPending ? t.common.saving : t.branches.saveChanges}
              </Button>
            </div>
          </form>

          <div className="mt-4 flex justify-end">
            <ConfirmDialog
              destructive
              title={
                isTh
                  ? `สร้าง QR เช็กอินใหม่สำหรับ "${branch.name}" ใช่หรือไม่?`
                  : `Regenerate Check-In QR for "${branch.name}"?`
              }
              description={
                isTh
                  ? 'สติกเกอร์ QR เช็กอินที่พิมพ์ติดหน้าร้านไว้เดิมจะใช้งานไม่ได้ทันที พนักงานต้องสแกนจากแผ่น QR ใหม่เท่านั้น'
                  : 'Printed check-in QR stickers currently posted at this branch will stop working immediately. You will need to print and replace them.'
              }
              confirmLabel={t.branches.regenerateQr}
              cancelLabel={t.common.cancel}
              onConfirm={handleRegenerateQr}
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={qrPending}
                  aria-busy={qrPending}
                >
                  {qrPending ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
                  ) : (
                    <QrCode className="size-4" strokeWidth={2} aria-hidden />
                  )}
                  {qrPending ? t.common.pleaseWait : t.branches.regenerateQr}
                </Button>
              }
            />
          </div>
        </div>
      )}
    </Card>
  );
}
