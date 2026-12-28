import { WashingMachine } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/lib/i18n/client';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';
import { LineBrowserBanner } from './line-browser-banner';
import { MaidHeaderSignOut } from './maid-header-sign-out';
import { maidSignOutAction } from './maid/actions';

export default async function MaidLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [authUser, { t }] = await Promise.all([
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LineBrowserBanner />

      <header className="sticky top-0 z-20 border-b border-border bg-paper pt-[env(safe-area-inset-top)] shadow-(--shadow-floating)">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <Link
            href="/maid"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-body font-semibold text-foreground"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
            </span>
            <span className="truncate">{t.common.staffAppName}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            <LanguageSwitcher compact />
            {authUser?.tenant && (
              <MaidHeaderSignOut signOutAction={maidSignOutAction} />
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 pb-8 sm:px-6">
        {children}
      </main>

      <footer className="py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-center text-caption text-muted-foreground">
        Powered by{' '}
        <span className="font-semibold text-foreground" translate="no">
          MiraLabs Solution
        </span>
      </footer>
    </div>
  );
}
