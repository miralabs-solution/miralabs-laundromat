import { LogOut, WashingMachine } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/lib/i18n/client';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';
import { LineBrowserBanner } from './line-browser-banner';
import { maidSignOutAction } from './maid/actions';

export default async function MaidLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [authUser, { t }] = await Promise.all([
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <LineBrowserBanner />

      <header className="sticky top-0 z-20 border-b border-border bg-paper shadow-(--shadow-floating)">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-2.5 sm:px-6">
          <Link
            href="/maid"
            className="flex items-center gap-2 text-body font-semibold text-foreground"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
            </span>
            <span>{t.common.staffAppName}</span>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            {authUser?.tenant && (
              <form action={maidSignOutAction}>
                <Button type="submit" variant="outline" size="sm">
                  <LogOut className="size-4" strokeWidth={2} aria-hidden />
                  <span className="hidden sm:inline">{t.common.signOut}</span>
                </Button>
              </form>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 pb-8 sm:px-6">
        {children}
      </main>

      <footer className="py-4 text-center text-caption text-muted-foreground">
        Powered by{' '}
        <span className="font-semibold text-foreground" translate="no">
          MiraLabs Solution
        </span>
      </footer>
    </div>
  );
}
