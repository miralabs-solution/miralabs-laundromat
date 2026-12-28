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
      className={`inline-flex items-center rounded-md border border-border bg-muted p-0.5 ${
        isPending ? 'opacity-70' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => setLocale('th')}
        disabled={isPending}
        aria-pressed={locale === 'th'}
        className={`inline-flex items-center justify-center rounded-md text-caption font-semibold transition-colors duration-150 ${
          compact ? 'min-h-11 min-w-11 px-2.5' : 'min-h-11 min-w-11 px-3'
        } ${
          locale === 'th'
            ? 'bg-paper text-primary-strong'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        TH
      </button>
      <button
        type="button"
        onClick={() => setLocale('en')}
        disabled={isPending}
        aria-pressed={locale === 'en'}
        className={`inline-flex items-center justify-center rounded-md text-caption font-semibold transition-colors duration-150 ${
          compact ? 'min-h-11 min-w-11 px-2.5' : 'min-h-11 min-w-11 px-3'
        } ${
          locale === 'en'
            ? 'bg-paper text-primary-strong'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        EN
      </button>
    </div>
  );
}
