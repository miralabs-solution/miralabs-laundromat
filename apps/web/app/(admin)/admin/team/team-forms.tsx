'use client';

import {
  Check,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import { useI18n } from '@/lib/i18n/client';
import {
  createMaidInviteAction,
  resetStaffPinAction,
  setStaffActiveStatusAction,
  toggleMemberBranchAction,
  type InviteActionState,
} from '../actions';

const INITIAL_STATE: InviteActionState = {};

function InviteDialog({
  branches,
  trigger,
}: {
  branches: Branch[];
  trigger: React.ReactNode;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [state, dispatch, isPending] = useActionState(createMaidInviteAction, INITIAL_STATE);

  const [open, setOpen] = useState(false);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  /** Set once a link has been generated, so the dialog shows the link instead of the form. */
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
  const [issuedBranchName, setIssuedBranchName] = useState<string | null>(null);
  const handledStateRef = useRef<InviteActionState | null>(null);

  const resetForm = useCallback(() => {
    setBranchId(branches[0]?.id ?? '');
    setDisplayName('');
    setPhone('');
    setCopied(false);
    setIssuedUrl(null);
    setIssuedBranchName(null);
  }, [branches]);

  useEffect(() => {
    if (handledStateRef.current === state) return;
    handledStateRef.current = state;

    if (state.error) toast.error(state.error);
    if (!state.inviteUrl) return;

    // The link is shown once and never re-fetched, so the dialog stays open
    // holding it until the invite is copied and the user closes it.
    setIssuedUrl(state.inviteUrl);
    setIssuedBranchName(state.branchName ?? null);
    setDisplayName('');
    setPhone('');
    if (state.success) toast.success(state.success);
  }, [state]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isPending) return;
    if (!nextOpen) resetForm();
    setOpen(nextOpen);
  };

  const handleCopy = async () => {
    if (!issuedUrl) return;
    try {
      await navigator.clipboard.writeText(issuedUrl);
      setCopied(true);
      toast.success(t.team.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(
        isTh
          ? 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกลิงก์จากช่องข้อความด้วยตนเอง'
          : 'Could not copy automatically. Please copy the link manually.'
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t.common.close}>
        <DialogHeader>
          <DialogTitle>{t.team.generateInviteTitle}</DialogTitle>
          <DialogDescription>
            {issuedUrl ? t.team.inviteKeepOpenHint : t.team.inviteDialogDesc}
          </DialogDescription>
        </DialogHeader>

        {issuedUrl ? (
          <>
            <DialogBody className="space-y-4">
              <div className="rounded-md border border-border bg-success-soft p-4">
                <p className="text-supporting font-semibold text-success">
                  {t.team.inviteReady}
                  {issuedBranchName ? ` (${issuedBranchName})` : ''}
                </p>
                <div className="mt-2 flex flex-col gap-2">
                  <Input
                    type="text"
                    readOnly
                    value={issuedUrl}
                    aria-label={t.team.inviteUrlLabel}
                    className="font-mono text-supporting"
                  />
                  <Button type="button" onClick={handleCopy}>
                    {copied ? (
                      <Check className="size-5" strokeWidth={2} aria-hidden />
                    ) : (
                      <Copy className="size-5" strokeWidth={2} aria-hidden />
                    )}
                    {copied ? t.team.copied : t.team.copyLink}
                  </Button>
                </div>
              </div>

              <p className="text-caption text-muted-foreground">{t.team.inviteDesc}</p>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIssuedUrl(null);
                  setIssuedBranchName(null);
                  setCopied(false);
                }}
              >
                <Plus className="size-4" strokeWidth={2} aria-hidden />
                {t.team.inviteAnother}
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                {t.common.close}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form action={dispatch} className="contents">
            <DialogBody className="space-y-4">
              <div>
                <FieldLabel htmlFor="invite-branch">{t.team.selectBranch} *</FieldLabel>
                <Select name="branchId" required value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger id="invite-branch">
                    <SelectValue placeholder={t.team.selectBranch} />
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="invite-name">
                    {t.auth.fullName} ({t.common.optional})
                  </FieldLabel>
                  <Input
                    id="invite-name"
                    name="displayName"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.team.namePlaceholder}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="invite-phone">
                    {t.auth.phone} ({t.common.optional})
                  </FieldLabel>
                  <Input
                    id="invite-phone"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0891234567"
                  />
                </div>
              </div>

              <p className="text-caption text-muted-foreground">{t.team.inviteDesc}</p>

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
                {isPending ? (
                  <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
                ) : (
                  <Link2 className="size-5" strokeWidth={2} aria-hidden />
                )}
                {isPending ? t.common.pleaseWait : t.team.generateButton}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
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

export function GenerateInviteButton({ branches }: { branches: Branch[] }) {
  const { t } = useI18n();
  return (
    <InviteDialog
      branches={branches}
      trigger={
        <Button>
          <Link2 className="size-4" strokeWidth={2} aria-hidden />
          {t.team.generateButton}
        </Button>
      }
    />
  );
}

export function InviteFirstStaffButton({ branches }: { branches: Branch[] }) {
  const { t } = useI18n();
  return (
    <InviteDialog
      branches={branches}
      trigger={
        <Button variant="outline" size="sm" className="mt-3">
          <Link2 className="size-4" strokeWidth={2} aria-hidden />
          {t.team.generateButton}
        </Button>
      }
    />
  );
}

export function MemberBranchAssigner({
  userId,
  memberName,
  assignedBranchIds,
  branches,
}: {
  userId: string;
  memberName: string;
  assignedBranchIds: string[];
  branches: Array<{ id: string; name: string }>;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [pendingBranchId, setPendingBranchId] = useState<string | null>(null);

  if (branches.length === 0) {
    return null;
  }

  const assignedSet = new Set(assignedBranchIds);

  const performToggle = async (branchId: string, assigned: boolean) => {
    setPendingBranchId(branchId);
    try {
      const res = await toggleMemberBranchAction({ userId, branchId, assigned });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ??
            (isTh ? 'อัปเดตสาขาประจำเรียบร้อยแล้ว' : 'Branch assignment updated.')
        );
      }
    } catch {
      toast.error(
        isTh
          ? 'เกิดข้อผิดพลาดในการอัปเดตสาขา กรุณาลองใหม่อีกครั้ง'
          : 'Network error while updating branch assignment. Please try again.'
      );
    } finally {
      setPendingBranchId(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {branches.map((branch) => {
        const assigned = assignedSet.has(branch.id);
        const busy = pendingBranchId === branch.id;
        const isLastAssignedBranch = assigned && assignedBranchIds.length === 1;

        const chipButton = (
          <button
            key={branch.id}
            type="button"
            disabled={Boolean(pendingBranchId)}
            onClick={isLastAssignedBranch ? undefined : () => void performToggle(branch.id, assigned)}
            aria-pressed={assigned}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-supporting font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
              assigned
                ? 'border-primary bg-ice text-primary-strong hover:bg-ice/80'
                : 'border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
            ) : assigned ? (
              <Check className="size-4" strokeWidth={2} aria-hidden />
            ) : (
              <Plus className="size-4" strokeWidth={2} aria-hidden />
            )}
            <span>{branch.name}</span>
          </button>
        );

        if (isLastAssignedBranch) {
          return (
            <ConfirmDialog
              key={branch.id}
              destructive
              title={
                isTh
                  ? `ถอดสาขาสุดท้ายของ ${memberName} ใช่หรือไม่?`
                  : `Remove ${memberName}'s last assigned branch?`
              }
              description={
                isTh
                  ? `หากถอดสาขา "${branch.name}" ออก พนักงานคนนี้จะไม่มีสาขาจำกัด และระบบจะอนุญาตให้เช็กอินได้ทุกสาขาในองค์กร`
                  : `Removing "${branch.name}" leaves no branch restriction — this staff member will be able to check in at all active branches in your organization.`
              }
              confirmLabel={isTh ? 'ยืนยันถอดสาขา' : 'Remove Branch'}
              cancelLabel={t.common.cancel}
              pending={busy}
              onConfirm={() => performToggle(branch.id, true)}
              trigger={chipButton}
            />
          );
        }

        return chipButton;
      })}
    </div>
  );
}

export function StaffAccountControls({
  userId,
  memberName,
  isActive,
  canResetPin,
  canToggleActive,
}: {
  userId: string;
  memberName: string;
  isActive: boolean;
  canResetPin: boolean;
  canToggleActive: boolean;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [statusPending, setStatusPending] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinPending, startPinTransition] = useTransition();

  const handleToggleActive = async (nextActive: boolean) => {
    setStatusPending(true);
    try {
      const res = await setStaffActiveStatusAction({
        userId,
        isActive: nextActive,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ??
            (nextActive
              ? isTh
                ? `เปิดใช้งานบัญชี ${memberName} แล้ว`
                : `${memberName} reactivated.`
              : isTh
                ? `ปิดใช้งานบัญชี ${memberName} แล้ว`
                : `${memberName} deactivated.`)
        );
      }
    } catch {
      toast.error(
        isTh ? 'ไม่สามารถอัปเดตสถานะบัญชีได้' : 'Failed to update staff account status.'
      );
    } finally {
      setStatusPending(false);
    }
  };

  const handleResetPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinValue.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      setPinError(
        isTh ? 'กรุณากรอกรหัส PIN ตัวเลข 4–6 หลัก' : 'PIN must be 4 to 6 numeric digits.'
      );
      return;
    }
    setPinError(null);
    startPinTransition(async () => {
      try {
        const res = await resetStaffPinAction({ userId, pin: cleaned });
        if (res.error) {
          setPinError(res.error);
        } else {
          toast.success(
            res.success ??
              (isTh
                ? `รีเซ็ตรหัส PIN สำหรับ ${memberName} เรียบร้อยแล้ว`
                : `PIN reset for ${memberName}.`)
          );
          setPinValue('');
          setPinOpen(false);
        }
      } catch {
        setPinError(
          isTh ? 'ไม่สามารถรีเซ็ต PIN ได้ กรุณาลองใหม่' : 'Failed to reset PIN. Please try again.'
        );
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canResetPin && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={statusPending || pinPending}
          onClick={() => {
            setPinValue('');
            setPinError(null);
            setPinOpen(true);
          }}
        >
          <KeyRound className="size-4" strokeWidth={2} aria-hidden />
          {t.team.resetPin}
        </Button>
      )}

      {canToggleActive &&
        (isActive ? (
          <ConfirmDialog
            destructive
            title={
              isTh ? `ปิดใช้งานบัญชี ${memberName}?` : `Deactivate ${memberName}?`
            }
            description={
              isTh
                ? 'พนักงานที่ถูกปิดใช้งานจะไม่สามารถเข้าสู่ระบบได้อีกจนกว่าจะเปิดใช้งานใหม่'
                : 'Deactivated staff will no longer be able to sign in until reactivated.'
            }
            confirmLabel={t.team.deactivate}
            cancelLabel={t.common.cancel}
            pending={statusPending}
            onConfirm={() => handleToggleActive(false)}
            trigger={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={statusPending || pinPending}
                aria-busy={statusPending}
                className="border-error/30 text-error hover:bg-error-soft hover:text-error"
              >
                {statusPending ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
                ) : (
                  <UserX className="size-4" strokeWidth={2} aria-hidden />
                )}
                {t.team.deactivate}
              </Button>
            }
          />
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={statusPending || pinPending}
            aria-busy={statusPending}
            onClick={() => void handleToggleActive(true)}
          >
            {statusPending ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <UserCheck className="size-4" strokeWidth={2} aria-hidden />
            )}
            {t.team.reactivate}
          </Button>
        ))}

      {canResetPin && (
        <Dialog open={pinOpen} onOpenChange={setPinOpen}>
        <DialogContent className="max-w-sm" closeLabel={t.common.close}>
          <DialogHeader>
            <DialogTitle>{t.team.resetPinTitle}</DialogTitle>
            <DialogDescription>{memberName}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPin}>
            <DialogBody className="space-y-3">
              {pinError && <Alert tone="error">{pinError}</Alert>}
              <div>
                <label
                  htmlFor={`reset-pin-${userId}`}
                  className="mb-1.5 block text-supporting font-semibold text-foreground"
                >
                  {t.auth.pin}
                </label>
                <Input
                  id={`reset-pin-${userId}`}
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  minLength={4}
                  maxLength={6}
                  required
                  value={pinValue}
                  onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="1234"
                  autoComplete="new-password"
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pinPending}
                onClick={() => setPinOpen(false)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={pinPending} aria-busy={pinPending}>
                {pinPending && <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />}
                {pinPending ? t.common.saving : t.common.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      )}
    </div>
  );
}
