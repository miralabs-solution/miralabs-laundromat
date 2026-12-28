'use client';

import { WashingMachine } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { buttonClasses } from '@/components/ui/button';
import { LanguageSwitcher, useI18n } from '@/lib/i18n/client';

export function AdminPublicHeader() {
  const pathname = usePathname();
  const { t } = useI18n();
  const isLoginPage = pathname === '/admin/login' || pathname.startsWith('/admin/login/');

  return (
    <header className="border-b border-border bg-paper print:hidden">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          href="/admin"
          className="flex min-w-0 items-center gap-2 text-body font-semibold text-foreground"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
          </span>
          <span className="truncate" translate="no">
            MiraLabs Laundry
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <LanguageSwitcher compact />
          {!isLoginPage && (
            <Link
              href="/admin/login"
              className={buttonClasses({ variant: 'default', size: 'sm' })}
            >
              {t.common.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
