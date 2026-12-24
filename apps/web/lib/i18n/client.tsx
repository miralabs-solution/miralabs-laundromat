'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { setLocaleAction } from './actions';
import { getDictionary, type Dictionary, type Locale } from './index';

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  isPending: boolean;
  setLocale: (next: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [isPending, startTransition] = useTransition();

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return;
      setLocaleState(next);
      startTransition(async () => {
        await setLocaleAction(next);
        router.refresh();
      });
    },
    [locale, router]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: getDictionary(locale),
      isPending,
      setLocale,
    }),
    [locale, isPending, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, isPending } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`inline-flex items-center rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] p-0.5 ${
        isPending ? 'opacity-70' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => setLocale('th')}
        disabled={isPending}
        aria-pressed={locale === 'th'}
        className={`rounded-md font-medium transition ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        } ${
          locale === 'th'
            ? 'bg-white text-[#2B5755] shadow-2xs'
            : 'text-[#646B73] hover:text-[#2D3136]'
        }`}
      >
        TH
      </button>
      <button
        type="button"
        onClick={() => setLocale('en')}
        disabled={isPending}
        aria-pressed={locale === 'en'}
        className={`rounded-md font-medium transition ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        } ${
          locale === 'en'
            ? 'bg-white text-[#2B5755] shadow-2xs'
            : 'text-[#646B73] hover:text-[#2D3136]'
        }`}
      >
        EN
      </button>
    </div>
  );
}
