import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { localizeMaidError } from '@/lib/maid-errors';
import { MaidPageHeader } from '../_components/maid-page-header';
import { MaidJoinForm } from './join-form';

export default async function MaidJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ token }, { locale, t }] = await Promise.all([searchParams, getServerI18n()]);

  if (!token) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <MaidPageHeader backHref="/" backLabel={t.maid.backToHome} />
        <Card className="text-center">
          <h1 className="text-section text-foreground">{t.auth.invalidInviteTitle}</h1>
          <p className="mt-2 text-supporting text-muted-foreground">
            {t.auth.invalidInviteDesc}
          </p>
          <Link
            href="/maid/login"
            className={buttonClasses({ variant: 'default', size: 'lg', className: 'mt-5 w-full' })}
          >
            {t.auth.maidSignInButton}
          </Link>
        </Card>
      </div>
    );
  }

  const inspected = await container.org.inspectMaidInvite(token);
  if (inspected.isErr()) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <MaidPageHeader backHref="/" backLabel={t.maid.backToHome} />
        <Card className="space-y-4 text-center">
          <Alert tone="error" title={t.auth.invalidInviteTitle}>
            {localizeMaidError(inspected.error.message, locale)}
          </Alert>
          <Link
            href="/maid/login"
            className={buttonClasses({ variant: 'outline', size: 'lg', className: 'w-full' })}
          >
            {t.auth.maidSignInButton}
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MaidPageHeader backHref="/" backLabel={t.maid.backToHome} />
      <MaidJoinForm
        inviteToken={token}
        branchName={inspected.value.branchName}
        defaultDisplayName={inspected.value.invite.displayName}
        defaultPhone={inspected.value.invite.phone}
      />
    </div>
  );
}
