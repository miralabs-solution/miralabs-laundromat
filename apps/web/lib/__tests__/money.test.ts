import { describe, expect, it } from 'vitest';
import { formatSatangToThb, parseThbToSatang } from '../money';

describe('THB <-> satang conversion & formatting', () => {
  it('converts floating-point-sensitive THB amounts safely to integer satang', () => {
    expect(parseThbToSatang('19.99')).toBe(1999);
    expect(parseThbToSatang('1250.50')).toBe(125050);
    expect(parseThbToSatang('1,850.55')).toBe(185055);
    expect(parseThbToSatang('0', { allowZero: true })).toBe(0);
    expect(parseThbToSatang('0')).toBeNull();
    expect(parseThbToSatang('-10')).toBeNull();
    expect(parseThbToSatang('abc')).toBeNull();
  });

  it('formats integer satang into THB strings without float drift or 100x bugs', () => {
    expect(formatSatangToThb(0)).toBe('฿0.00');
    expect(formatSatangToThb(5)).toBe('฿0.05');
    expect(formatSatangToThb(125000)).toBe('฿1,250.00');
    expect(formatSatangToThb(-185050)).toBe('-฿1,850.50');
  });
});
