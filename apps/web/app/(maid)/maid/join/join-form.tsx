'use client';

import { Loader2 } from 'lucide-react';
import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/client';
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
  const { locale, t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    registerMaidFromInviteAction,
    INITIAL_STATE
  );

  return (
    <Card className="mx-auto max-w-md">
      <p className="text-caption font-semibold text-primary-strong">
        {t.auth.maidJoinEyebrow}
      </p>
      <h1 className="mt-1 text-title text-foreground">
        {t.auth.maidJoinTitle} ({branchName})
      </h1>
      <p className="mt-1 text-supporting text-muted-foreground">
        {t.auth.maidJoinSubtitle}
      </p>

      {state.error && (
        <Alert tone="error" className="mt-4">
          {state.error}
        </Alert>
      )}

      <form action={dispatch} className="mt-6 space-y-4">
        <input type="hidden" name="inviteToken" value={inviteToken} />

        <div>
          <label
            htmlFor="join-name"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.fullName}
          </label>
          <Input
            id="join-name"
            name="displayName"
            type="text"
            required
            defaultValue={defaultDisplayName ?? ''}
            placeholder={locale === 'th' ? 'คุณนก' : 'Khun Nok'}
          />
        </div>

        <div>
          <label
            htmlFor="join-phone"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.phone}
          </label>
          <Input
            id="join-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            required
            defaultValue={defaultPhone ?? ''}
            placeholder="0891234567"
          />
        </div>

        <div>
          <label
            htmlFor="join-pin"
            className="mb-1.5 block text-supporting font-semibold text-foreground"
          >
            {t.auth.pin}
          </label>
          <Input
            id="join-pin"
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
          {isPending ? t.common.pleaseWait : t.auth.maidJoinButton}
        </Button>
      </form>

      <Alert tone="info" className="mt-5">
        {locale === 'th'
          ? 'คำแนะนำ: หลังลงทะเบียนแล้ว กด "เพิ่มไปยังหน้าจอโฮม" เพื่อเปิดเช็กอินได้ทันทีในแตะเดียว'
          : "Tip: After registering, add this page to your phone's Home Screen for quick one-tap check-in."}
      </Alert>
    </Card>
  );
}
