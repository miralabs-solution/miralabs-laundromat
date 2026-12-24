export type Locale = 'th' | 'en';

export const DEFAULT_LOCALE: Locale = 'th';
export const LOCALE_COOKIE = 'laundro_locale';

export function isLocale(value: unknown): value is Locale {
  return value === 'th' || value === 'en';
}
