import Link from 'next/link';
import type { ReactNode } from 'react';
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
    <div className="min-h-screen bg-[#F7F7F5] text-[#2D3136]">
      <LineBrowserBanner />

      <header className="sticky top-0 z-20 border-b border-[#E6E5E0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <Link
            href="/maid"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#2D3136]"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3B6E6C]" />
            {t.common.staffAppName}
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            {authUser?.tenant && (
              <form action={maidSignOutAction}>
                <button
                  type="submit"
                  className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#646B73]"
                >
                  {t.common.signOut}
                </button>
              </form>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 py-6 pb-12">{children}</main>
    </div>
  );
}
