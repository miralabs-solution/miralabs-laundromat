import { cookies } from 'next/headers';
import { getDictionary, type Dictionary } from './index';
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from './types';

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
}

export async function getServerI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await getServerLocale();
  return { locale, t: getDictionary(locale) };
}
