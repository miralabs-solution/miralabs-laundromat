import { WashingMachine } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { buttonClasses } from '@/components/ui/button';
import { LanguageSwitcher } from '@/lib/i18n/client';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';
import { signOutAction } from './admin/actions';
import { AdminShell } from './admin-shell';

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [authUser, { t }] = await Promise.all([
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  if (authUser && authUser.tenant?.role !== 'maid') {
    return (
      <AdminShell
        user={{
          displayName: authUser.displayName,
          email: authUser.email,
          role: authUser.tenant?.role,
        }}
        signOutAction={signOutAction}
      >
        {children}
      </AdminShell>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-paper print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2 text-body font-semibold text-foreground"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
            </span>
            <span translate="no">MiraLabs Laundry</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher compact />
            <Link
              href="/admin/login"
              className={buttonClasses({ variant: 'default', size: 'sm' })}
            >
              {t.common.signIn}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        {children}
      </main>

      <footer className="py-4 text-center text-caption text-muted-foreground print:hidden">
        Powered by{' '}
        <span className="font-semibold text-foreground" translate="no">
          MiraLabs Solution
        </span>
      </footer>
    </div>
  );
}
