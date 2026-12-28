import type { Locale } from './i18n';

const TIME_ZONE = 'Asia/Bangkok';

function intlLocale(locale: Locale): string {
  return locale === 'th' ? 'th-TH' : 'en-GB';
}

export function formatDateTime(date: Date | string, locale: Locale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatDate(date: Date | string, locale: Locale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatTime(date: Date | string, locale: Locale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatMonthYear(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Returns { year, month (1..12), ym ('YYYY-MM') } in Asia/Bangkok (UTC+7),
 * avoiding UTC month/day drift between 00:00 and 06:59 ICT (17:00-23:59 UTC).
 */
export function getBangkokYearMonth(date: Date = new Date()): {
  year: number;
  month: number;
  ym: string;
} {
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const year = bkk.getUTCFullYear();
  const month = bkk.getUTCMonth() + 1;
  return {
    year,
    month,
    ym: `${year}-${String(month).padStart(2, '0')}`,
  };
}

/**
 * Returns 'YYYY-MM-DD' in Asia/Bangkok (UTC+7).
 */
export function getBangkokIsoDate(date: Date = new Date()): string {
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const year = bkk.getUTCFullYear();
  const month = String(bkk.getUTCMonth() + 1).padStart(2, '0');
  const day = String(bkk.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a (year, month 1..12) pair into a localized month-year label in Asia/Bangkok.
 */
export function formatYearMonth(year: number, month: number, locale: Locale): string {
  // Mid-month UTC timestamp guarantees Asia/Bangkok stays within the exact month
  const anchor = new Date(Date.UTC(year, month - 1, 15, 0, 0, 0));
  return formatMonthYear(anchor, locale);
}
