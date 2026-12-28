'use client';

import { Check, Copy, Link2, Loader2, Plus } from 'lucide-react';
import { useActionState, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { Branch } from '@laundro/mod-org';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import {
  createMaidInviteAction,
  toggleMemberBranchAction,
  type InviteActionState,
} from '../actions';

const INITIAL_STATE: InviteActionState = {};

export function GenerateInviteForm({ branches }: { branches: Branch[] }) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [state, dispatch, isPending] = useActionState(
    createMaidInviteAction,
    INITIAL_STATE
  );
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!state.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(state.inviteUrl);
      setCopied(true);
      toast.success(t.team.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <Card>
      <h2 className="text-section text-foreground">{t.team.generateInviteTitle}</h2>
      <p className="mt-1 text-supporting text-muted-foreground">
        {isTh
          ? 'ส่งลิงก์นี้ให้แม่บ้านผ่าน LINE หรือ SMS เพื่อลงทะเบียนชื่อ เบอร์โทร และรหัส PIN 4–6 หลัก (ลิงก์หมดอายุใน 72 ชั่วโมง)'
          : 'Share this link via SMS or chat. The maid opens it on their phone to register their name, phone number, and 4–6 digit PIN. Links expire in 72 hours.'}
      </p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="invite-branch"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.team.selectBranch} *
          </label>
          <Select id="invite-branch" name="branchId" required defaultValue={branches[0]?.id ?? ''}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="invite-name"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.fullName} ({t.common.optional})
          </label>
          <Input
            id="invite-name"
            name="displayName"
            type="text"
            placeholder={isTh ? 'คุณนก' : 'Khun Nok'}
          />
        </div>

        <div>
          <label
            htmlFor="invite-phone"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.phone} ({t.common.optional})
          </label>
          <Input id="invite-phone" name="phone" type="tel" placeholder="0891234567" />
        </div>

        <div className="flex items-end">
          <Button type="submit" aria-busy={isPending} className="w-full">
            {isPending ? (
              <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
            ) : (
              <Link2 className="size-5" strokeWidth={2} aria-hidden />
            )}
            {isPending ? t.common.pleaseWait : t.team.generateButton}
          </Button>
        </div>
      </form>

      {state.inviteUrl && (
        <div className="mt-5 rounded-md border border-border bg-success-soft p-4">
          <p className="text-supporting font-semibold text-success">
            {isTh ? 'ลิงก์เชิญพร้อมใช้งาน' : 'Invite Link Ready'} ({state.branchName})
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              type="text"
              readOnly
              value={state.inviteUrl}
              className="font-mono text-supporting"
            />
            <Button type="button" onClick={handleCopy} className="shrink-0">
              {copied ? (
                <Check className="size-5" strokeWidth={2} aria-hidden />
              ) : (
                <Copy className="size-5" strokeWidth={2} aria-hidden />
              )}
              {copied ? t.team.copied : t.team.copyLink}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function MemberBranchAssigner({
  userId,
  assignedBranchIds,
  branches,
}: {
  userId: string;
  assignedBranchIds: string[];
  branches: Array<{ id: string; name: string }>;
}) {
  const { locale } = useI18n();
  const isTh = locale === 'th';
  const [pendingBranchId, setPendingBranchId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (branches.length === 0) {
    return null;
  }

  const assignedSet = new Set(assignedBranchIds);

  const handleToggle = (branchId: string, assigned: boolean) => {
    setPendingBranchId(branchId);
    startTransition(async () => {
      const res = await toggleMemberBranchAction({ userId, branchId, assigned });
      setPendingBranchId(null);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(isTh ? 'อัปเดตสาขาประจำเรียบร้อยแล้ว' : 'Branch assignment updated.');
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {branches.map((branch) => {
        const assigned = assignedSet.has(branch.id);
        const busy = pendingBranchId === branch.id;
        return (
          <button
            key={branch.id}
            type="button"
            disabled={Boolean(pendingBranchId)}
            onClick={() => handleToggle(branch.id, assigned)}
            aria-pressed={assigned}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-caption font-semibold transition-colors duration-150 ${
              assigned
                ? 'border-primary bg-ice text-primary-strong hover:bg-ice/80'
                : 'border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" strokeWidth={2} aria-hidden />
            ) : assigned ? (
              <Check className="size-3.5" strokeWidth={2} aria-hidden />
            ) : (
              <Plus className="size-3.5" strokeWidth={2} aria-hidden />
            )}
            <span>{branch.name}</span>
          </button>
        );
      })}
    </div>
  );
}
