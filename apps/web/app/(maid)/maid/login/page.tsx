import { redirect } from 'next/navigation';
import { getServerI18n } from '@/lib/i18n/server';
import { sanitizeMaidNextPath } from '@/lib/maid-redirect';
import { resolveAuthenticatedUser } from '@/lib/session';
import { MaidPageHeader } from '../_components/maid-page-header';
import { MaidPinLoginForm } from './login-form';

export default async function MaidLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, authUser, { t }] = await Promise.all([
    searchParams,
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  const nextPath = sanitizeMaidNextPath(next);

  if (authUser?.tenant?.role === 'maid') {
    redirect(nextPath);
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <MaidPageHeader backHref="/" backLabel={t.maid.backToHome} />
      <MaidPinLoginForm nextPath={nextPath} />
    </div>
  );
}
