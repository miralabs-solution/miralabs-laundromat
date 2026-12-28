import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';
import { OwnerAuthForm } from './auth-form';

export default async function AdminLoginPage() {
  const [authUser, { locale }] = await Promise.all([
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  if (authUser && authUser.tenant?.role !== 'maid') {
    redirect('/admin');
  }

  return (
    <div className="mx-auto max-w-md space-y-4 py-6">
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-supporting font-semibold text-primary-strong hover:underline"
      >
        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
        {locale === 'th' ? 'กลับหน้าแรก' : 'Back to Home'}
      </Link>
      <OwnerAuthForm />
    </div>
  );
}
