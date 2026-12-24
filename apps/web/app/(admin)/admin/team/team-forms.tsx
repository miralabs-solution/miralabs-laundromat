'use client';

import { useActionState, useState } from 'react';
import type { Branch } from '@laundro/mod-org';
import { useI18n } from '@/lib/i18n/client';
import { createMaidInviteAction, type InviteActionState } from '../actions';

const INITIAL_STATE: InviteActionState = {};

export function GenerateInviteForm({ branches }: { branches: Branch[] }) {
  const { locale, t } = useI18n();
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
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <h2 className="text-base font-semibold text-[#2D3136]">
        {t.team.generateInviteTitle}
      </h2>
      <p className="mt-0.5 text-xs text-[#646B73]">
        {locale === 'th'
          ? 'ส่งลิงก์นี้ให้แม่บ้านผ่าน LINE หรือ SMS เพื่อลงทะเบียนชื่อ เบอร์โทร และรหัส PIN 4–6 หลัก (ลิงก์หมดอายุใน 72 ชั่วโมง)'
          : 'Share this link via SMS or chat. The maid opens it on their phone to register their name, phone number, and 4–6 digit PIN. Links expire in 72 hours.'}
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-2.5 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}

      <form action={dispatch} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="invite-branch" className="block text-xs font-medium text-[#646B73]">
            {t.team.selectBranch} *
          </label>
          <select
            id="invite-branch"
            name="branchId"
            required
            defaultValue={branches[0]?.id ?? ''}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="invite-name" className="block text-xs font-medium text-[#646B73]">
            {t.auth.fullName} ({t.common.optional})
          </label>
          <input
            id="invite-name"
            name="displayName"
            type="text"
            placeholder={locale === 'th' ? 'คุณนก' : 'Khun Nok'}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="invite-phone" className="block text-xs font-medium text-[#646B73]">
            {t.auth.phone} ({t.common.optional})
          </label>
          <input
            id="invite-phone"
            name="phone"
            type="tel"
            placeholder="0891234567"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg bg-[#3B6E6C] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {isPending ? t.common.pleaseWait : t.team.generateButton}
          </button>
        </div>
      </form>

      {state.inviteUrl && (
        <div className="mt-5 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] p-4">
          <p className="text-xs font-semibold text-[#2D5A52]">
            {locale === 'th' ? 'ลิงก์เชิญพร้อมใช้งาน' : 'Invite Link Ready'} ({state.branchName})
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={state.inviteUrl}
              className="w-full rounded-lg border border-[#C6DDD8] bg-white px-3 py-2 font-mono text-xs text-[#2D3136]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 rounded-lg bg-[#3B6E6C] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#315C5A]"
            >
              {copied ? t.team.copied : t.team.copyLink}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
