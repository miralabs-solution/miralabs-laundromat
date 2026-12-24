'use client';

import { useActionState } from 'react';
import { registerMaidFromInviteAction, type MaidActionState } from '../actions';

const INITIAL_STATE: MaidActionState = {};

export function MaidJoinForm({
  inviteToken,
  branchName,
  defaultDisplayName,
  defaultPhone,
}: {
  inviteToken: string;
  branchName: string;
  defaultDisplayName?: string;
  defaultPhone?: string;
}) {
  const [state, dispatch, isPending] = useActionState(
    registerMaidFromInviteAction,
    INITIAL_STATE
  );

  return (
    <div className="rounded-2xl border border-[#E6E5E0] bg-white p-6 shadow-xs">
      <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
        Staff Onboarding
      </p>
      <h1 className="mt-1 text-xl font-semibold text-[#2D3136]">
        Join {branchName}
      </h1>
      <p className="mt-1 text-sm text-[#646B73]">
        Enter your name, phone number, and choose a 4–6 digit PIN for daily check-in.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-3 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}

      <form action={dispatch} className="mt-6 space-y-4">
        <input type="hidden" name="inviteToken" value={inviteToken} />

        <div>
          <label htmlFor="join-name" className="block text-xs font-medium text-[#646B73]">
            Display Name
          </label>
          <input
            id="join-name"
            name="displayName"
            type="text"
            required
            defaultValue={defaultDisplayName ?? ''}
            placeholder="Khun Nok"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-base text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="join-phone" className="block text-xs font-medium text-[#646B73]">
            Phone Number
          </label>
          <input
            id="join-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            defaultValue={defaultPhone ?? ''}
            placeholder="0891234567"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-base text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="join-pin" className="block text-xs font-medium text-[#646B73]">
            Create 4–6 Digit PIN
          </label>
          <input
            id="join-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4,6}"
            minLength={4}
            maxLength={6}
            required
            placeholder="••••"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#DCDCD5] bg-[#FAFAF8] px-4 text-center text-xl tracking-[0.4em] text-[#2D3136] outline-none focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 min-h-[52px] w-full rounded-xl bg-[#3B6E6C] px-5 text-base font-semibold text-white transition active:scale-[0.99] hover:bg-[#315C5A] disabled:opacity-60"
        >
          {isPending ? 'Setting up account...' : 'Complete Registration'}
        </button>
      </form>

      <p className="mt-5 rounded-xl bg-[#F2F2EE] p-3 text-center text-xs text-[#646B73]">
        Tip: After registering, add this page to your phone&apos;s Home Screen for quick
        one-tap check-in.
      </p>
    </div>
  );
}
