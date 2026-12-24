/**
 * Converts a user-entered THB decimal string/number into safe integer satang
 * using Math.round(baht * 100). Returns null if invalid.
 */
export function parseThbToSatang(
  input: string | number,
  options: { allowZero?: boolean } = {}
): number | null {
  const raw = typeof input === 'number' ? String(input) : input.trim().replace(/,/g, '');
  if (!raw) {
    return options.allowZero ? 0 : null;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  if (options.allowZero ? parsed < 0 : parsed <= 0) {
    return null;
  }
  return Math.round(parsed * 100);
}

/**
 * Formats integer satang into a Thai Baht display string (e.g. 125000 -> "฿1,250.00").
 * Presentation-layer only (AGENTS.md Satang Standard).
 */
export function formatSatangToThb(satang: number): string {
  const safeInt = Number.isFinite(satang) ? Math.trunc(satang) : 0;
  const sign = safeInt < 0 ? '-' : '';
  const absSatang = Math.abs(safeInt);
  const baht = Math.floor(absSatang / 100);
  const remainder = absSatang % 100;
  return `${sign}฿${baht.toLocaleString('en-US')}.${String(remainder).padStart(2, '0')}`;
}
