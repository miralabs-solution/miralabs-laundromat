import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '../i18n/dictionaries/en';
import { th } from '../i18n/dictionaries/th';

describe('maid i18n dictionary & public assets', () => {
  it('keeps en.maid and th.maid keys in parity with no empty values', () => {
    const enKeys = Object.keys(en.maid).sort();
    const thKeys = Object.keys(th.maid).sort();
    expect(thKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const k = key as keyof typeof en.maid;
      expect(en.maid[k].trim().length).toBeGreaterThan(0);
      expect(th.maid[k].trim().length).toBeGreaterThan(0);
    }
  });

  it('uses standardized Thai spelling เช็กอิน / เช็กเอาต์ (never เช็ค)', () => {
    for (const value of Object.values(th.maid)) {
      expect(value).not.toContain('เช็ค');
    }
  });

  it('includes public/icon.svg and public/favicon.ico for PWA manifest and browser requests', () => {
    const publicDir = resolve(process.cwd(), 'apps/web/public');
    const iconPath = resolve(publicDir, 'icon.svg');
    const faviconPath = resolve(publicDir, 'favicon.ico');

    expect(existsSync(iconPath)).toBe(true);
    expect(existsSync(faviconPath)).toBe(true);

    const svg = readFileSync(iconPath, 'utf8');
    expect(svg).toContain('<svg');

    const ico = readFileSync(faviconPath);
    // Valid ICO header starts with 00 00 01 00
    expect(ico.length).toBeGreaterThan(22);
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
  });
});
