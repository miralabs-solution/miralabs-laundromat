'use client';

import { useActionState, useState } from 'react';
import { useI18n } from '@/lib/i18n/client';
import {
  signInOwnerAction,
  signUpOwnerAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};

export function OwnerAuthForm() {
  const { t } = useI18n();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [signInState, signInDispatch, signInPending] = useActionState(
    signInOwnerAction,
    INITIAL_STATE
  );
  const [signUpState, signUpDispatch, signUpPending] = useActionState(
    signUpOwnerAction,
    INITIAL_STATE
  );

  const state = mode === 'signin' ? signInState : signUpState;
  const isPending = mode === 'signin' ? signInPending : signUpPending;

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#E6E5E0] bg-white p-8 shadow-xs">
      <div className="mb-6">
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          {t.common.ownerConsole}
        </p>
        <h1 className="mt-1 text-xl font-semibold text-[#2D3136]">
          {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          {mode === 'signin' ? t.auth.signInSubtitle : t.auth.signUpSubtitle}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#F2F2EE] p-1 text-sm">
        <button
          type="button"
          onClick={() => setMode('signin')}
          className={`rounded-lg py-2 font-medium transition ${
            mode === 'signin'
              ? 'bg-white text-[#2D3136] shadow-xs'
              : 'text-[#646B73] hover:text-[#2D3136]'
          }`}
        >
          {t.common.signIn}
        </button>
        <button
          type="button"
          onClick={() => setMode('signup')}
          className={`rounded-lg py-2 font-medium transition ${
            mode === 'signup'
              ? 'bg-white text-[#2D3136] shadow-xs'
              : 'text-[#646B73] hover:text-[#2D3136]'
          }`}
        >
          {t.common.signUp}
        </button>
      </div>

      {state.error && (
        <div className="mb-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-4 py-3 text-sm text-[#8F3B3B]">
          {state.error}
        </div>
      )}

      {state.success && (
        <div className="mb-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-4 py-3 text-sm text-[#2D5A52]">
          {state.success}
        </div>
      )}

      <form
        action={mode === 'signin' ? signInDispatch : signUpDispatch}
        className="space-y-4"
      >
        {mode === 'signup' && (
          <>
            <div>
              <label
                htmlFor="displayName"
                className="block text-xs font-medium text-[#646B73]"
              >
                {t.auth.fullName}
              </label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                required
                placeholder="Somchai Jaidee"
                className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none transition focus:border-[#3B6E6C] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="phone" className="block text-xs font-medium text-[#646B73]">
                {t.auth.phone}
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                placeholder="0812345678"
                className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none transition focus:border-[#3B6E6C] focus:bg-white"
              />
            </div>
          </>
        )}

        <div>
          <label htmlFor="email" className="block text-xs font-medium text-[#646B73]">
            {t.auth.email}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="owner@laundromat.co"
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none transition focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-medium text-[#646B73]">
            {t.auth.password}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder={t.auth.passwordPlaceholder}
            className="mt-1.5 w-full rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#2D3136] outline-none transition focus:border-[#3B6E6C] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 w-full rounded-lg bg-[#3B6E6C] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
        >
          {isPending
            ? t.common.pleaseWait
            : mode === 'signin'
              ? t.common.signIn
              : t.auth.createOwnerButton}
        </button>
      </form>
    </div>
  );
}
