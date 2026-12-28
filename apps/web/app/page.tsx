import { Building2, Smartphone, WashingMachine } from 'lucide-react';
import Link from 'next/link';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LanguageSwitcher } from '@/lib/i18n/client';
import { getServerI18n } from '@/lib/i18n/server';
import { resolveAuthenticatedUser } from '@/lib/session';

export default async function HomePage() {
  const [authUser, { t }] = await Promise.all([
    resolveAuthenticatedUser().catch(() => null),
    getServerI18n(),
  ]);

  const role = authUser?.tenant?.role;
  const ownerHref = authUser && role !== 'maid' ? '/admin' : '/admin/login';
  const maidHref = role === 'maid' ? '/maid' : '/maid/login';

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center bg-background px-4 py-8 sm:px-6">
      <Card className="w-full text-center">
        <div className="mb-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-supporting font-semibold text-primary-strong">
            <WashingMachine className="size-5" strokeWidth={2} aria-hidden />
            <span translate="no">MiraLabs Laundry</span>
          </span>
          <LanguageSwitcher compact />
        </div>

        <h1 className="text-hero text-foreground">{t.common.appName}</h1>
        <p className="mt-2 text-supporting text-muted-foreground">{t.landing.subtitle}</p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href={ownerHref}
            className={buttonClasses({ variant: 'default', size: 'lg' })}
          >
            <Building2 className="size-5" strokeWidth={2} aria-hidden />
            {t.landing.openAdmin}
          </Link>
          <Link
            href={maidHref}
            className={buttonClasses({ variant: 'secondary', size: 'lg' })}
          >
            <Smartphone className="size-5" strokeWidth={2} aria-hidden />
            {t.landing.maidPortal}
          </Link>
        </div>

        <p className="mt-6 border-t border-border pt-4 text-caption text-muted-foreground">
          Powered by{' '}
          <span className="font-semibold text-foreground" translate="no">
            MiraLabs Solution
          </span>
        </p>
      </Card>
    </main>
  );
}
