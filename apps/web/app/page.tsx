import Link from 'next/link';
import { LanguageSwitcher } from '@/lib/i18n/client';
import { getServerI18n } from '@/lib/i18n/server';

export default async function HomePage() {
  const { t } = await getServerI18n();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center bg-[#F7F7F5] p-6 text-center text-[#2D3136]">
      <div className="w-full rounded-2xl border border-[#E6E5E0] bg-white p-8 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
            MiraLabs
          </p>
          <LanguageSwitcher compact />
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#2D3136]">
          {t.common.appName}
        </h1>
        <p className="mt-2 text-sm text-[#646B73]">{t.landing.subtitle}</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/admin"
            className="rounded-lg bg-[#3B6E6C] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#315C5A]"
          >
            {t.landing.openAdmin}
          </Link>
          <Link
            href="/maid/login"
            className="rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-5 py-2.5 text-sm font-medium text-[#2D3136] transition hover:bg-[#EFEFEA]"
          >
            {t.landing.maidPortal}
          </Link>
        </div>
      </div>
    </main>
  );
}
