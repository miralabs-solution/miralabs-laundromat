'use client';

import { Loader2 } from 'lucide-react';
import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
import { loginMaidByPinAction, type MaidActionState } from '../actions';

const INITIAL_STATE: MaidActionState = {};

export function MaidPinLoginForm({ nextPath = '/maid' }: { nextPath?: string }) {
  const { t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    loginMaidByPinAction,
    INITIAL_STATE
  );

  return (
    <Card className="mx-auto max-w-md">
      <p className="text-caption font-semibold text-primary-strong">
        {t.auth.maidLoginEyebrow}
      </p>
      <h1 className="mt-1 text-title text-foreground">{t.auth.maidLoginTitle}</h1>
      <p className="mt-1 text-supporting text-muted-foreground">
        {t.auth.maidLoginSubtitle}
      </p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}

      <form action={dispatch} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={nextPath} />
        <div>
          <label
            htmlFor="maid-phone"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.phone}
          </label>
          <Input
            id="maid-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            placeholder="0891234567"
          />
        </div>

        <div>
          <label
            htmlFor="maid-pin"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.pin}
          </label>
          <Input
            id="maid-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4,6}"
            minLength={4}
            maxLength={6}
            required
            placeholder="••••"
            className="text-center text-section tracking-[0.4em]"
          />
        </div>

        <Button type="submit" size="lg" aria-busy={isPending} className="mt-2 w-full">
          {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
          {isPending ? t.common.pleaseWait : t.auth.maidSignInButton}
        </Button>
      </form>
    </Card>
  );
}
