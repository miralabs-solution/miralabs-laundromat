import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { MaidJoinForm } from './join-form';

export default async function MaidJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ token }, { t }] = await Promise.all([searchParams, getServerI18n()]);

  if (!token) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <h1 className="text-section text-foreground">{t.auth.invalidInviteTitle}</h1>
        <p className="mt-2 text-supporting text-muted-foreground">
          {t.auth.invalidInviteDesc}
        </p>
        <Link
          href="/maid/login"
          className={buttonClasses({ variant: 'default', size: 'lg', className: 'mt-5' })}
        >
          {t.auth.maidSignInButton}
        </Link>
      </Card>
    );
  }

  const inspected = await container.org.inspectMaidInvite(token);
  if (inspected.isErr()) {
    return (
      <Card className="mx-auto max-w-md space-y-4 text-center">
        <Alert tone="error" title={t.auth.invalidInviteTitle}>
          {inspected.error.message}
        </Alert>
        <Link
          href="/maid/login"
          className={buttonClasses({ variant: 'outline', size: 'lg', className: 'w-full' })}
        >
          {t.auth.maidSignInButton}
        </Link>
      </Card>
    );
  }

  return (
    <MaidJoinForm
      inviteToken={token}
      branchName={inspected.value.branchName}
      defaultDisplayName={inspected.value.invite.displayName}
      defaultPhone={inspected.value.invite.phone}
    />
  );
}
