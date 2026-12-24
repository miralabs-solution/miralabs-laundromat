import { en, type Dictionary } from './dictionaries/en';
import { th } from './dictionaries/th';
import type { Locale } from './types';

export type { Dictionary, Locale };
export { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from './types';

const DICTIONARIES: Record<Locale, Dictionary> = {
  th,
  en,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.th;
}
