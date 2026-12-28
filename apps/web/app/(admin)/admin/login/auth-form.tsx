'use client';

import { Loader2 } from 'lucide-react';
import { useActionState, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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

  useEffect(() => {
    if (signUpState.success) {
      setPassword('');
    }
  }, [signUpState]);

  return (
    <Card className="mx-auto max-w-md">
      <div className="mb-6">
        <p className="text-caption font-semibold text-primary-strong">
          {t.common.ownerConsole}
        </p>
        <h1 className="mt-1 text-title text-foreground">
          {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
        </h1>
        <p className="mt-1 text-supporting text-muted-foreground">
          {mode === 'signin' ? t.auth.signInSubtitle : t.auth.signUpSubtitle}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 rounded-md bg-muted p-1">
        <button
          type="button"
          disabled={isPending}
          onClick={() => setMode('signin')}
          className={`min-h-[44px] rounded-md text-supporting font-semibold transition-colors duration-150 ${
            mode === 'signin'
              ? 'bg-paper text-primary-strong'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t.common.signIn}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setMode('signup')}
          className={`min-h-[44px] rounded-md text-supporting font-semibold transition-colors duration-150 ${
            mode === 'signup'
              ? 'bg-paper text-primary-strong'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t.common.signUp}
        </button>
      </div>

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

      <form
        action={mode === 'signin' ? signInDispatch : signUpDispatch}
        className="space-y-4"
      >
        {mode === 'signup' && (
          <>
            <div>
              <label
                htmlFor="displayName"
                className="mb-1.5 block text-supporting font-semibold text-foreground"
              >
                {t.auth.fullName}
              </label>
              <Input
                id="displayName"
                name="displayName"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Somchai Jaidee"
              />
            </div>
            <div>
              <label
                htmlFor="phone"
                className="mb-1.5 block text-supporting font-semibold text-foreground"
              >
                {t.auth.phone}
              </label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812345678"
              />
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.email}
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@laundromat.co"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.password}
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.auth.passwordPlaceholder}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          aria-busy={isPending}
          className="mt-2 w-full"
        >
          {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
          {isPending
            ? t.common.pleaseWait
            : mode === 'signin'
              ? t.common.signIn
              : t.auth.createOwnerButton}
        </Button>
      </form>
    </Card>
  );
}
