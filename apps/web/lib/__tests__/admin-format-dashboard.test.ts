import { describe, expect, it } from 'vitest';
import { pickLatestAttendanceByBranch } from '../admin-dashboard';
import {
  formatYearMonth,
  getBangkokIsoDate,
  getBangkokYearMonth,
} from '../format';

describe('Asia/Bangkok date & month helpers (UTC+7 boundary)', () => {
  it('stays on current Bangkok date/month at 16:59:59Z (23:59:59 ICT)', () => {
    const beforeMidnightIct = new Date('2026-01-31T16:59:59.000Z');
    expect(getBangkokIsoDate(beforeMidnightIct)).toBe('2026-01-31');
    expect(getBangkokYearMonth(beforeMidnightIct)).toEqual({
      year: 2026,
      month: 1,
      ym: '2026-01',
    });
  });

  it('rolls over to next Bangkok date/month at 17:00:00Z (00:00:00 ICT)', () => {
    const midnightIct = new Date('2026-01-31T17:00:00.000Z');
    expect(getBangkokIsoDate(midnightIct)).toBe('2026-02-01');
    expect(getBangkokYearMonth(midnightIct)).toEqual({
      year: 2026,
      month: 2,
      ym: '2026-02',
    });
  });

  it('handles New Year rollover in Asia/Bangkok at 2026-12-31T17:00:00Z', () => {
    const newYearIct = new Date('2026-12-31T17:00:00.000Z');
    expect(getBangkokIsoDate(newYearIct)).toBe('2027-01-01');
    expect(getBangkokYearMonth(newYearIct)).toEqual({
      year: 2027,
      month: 1,
      ym: '2027-01',
    });
  });

  it('formats year/month accurately in both EN and TH without timezone drift', () => {
    expect(formatYearMonth(2026, 2, 'en')).toContain('February');
    expect(formatYearMonth(2026, 2, 'en')).toContain('2026');
    expect(formatYearMonth(2026, 2, 'th')).toContain('กุมภาพันธ์');
  });
});

describe('pickLatestAttendanceByBranch', () => {
  it('keeps the newest attendance row when rows arrive newest-first', () => {
    const newest = {
      id: 'att-new',
      branchId: 'b-1',
      checkInAt: new Date('2026-12-28T08:00:00.000Z'),
    };
    const oldest = {
      id: 'att-old',
      branchId: 'b-1',
      checkInAt: new Date('2026-12-28T02:00:00.000Z'),
    };

    const map = pickLatestAttendanceByBranch([newest, oldest]);
    expect(map.get('b-1')?.id).toBe('att-new');
  });

  it('picks the newest attendance row per branch even when input is unsorted', () => {
    const rows = [
      { id: 'b1-early', branchId: 'b-1', checkInAt: new Date('2026-12-28T01:00:00.000Z') },
      { id: 'b2-late', branchId: 'b-2', checkInAt: new Date('2026-12-28T09:30:00.000Z') },
      { id: 'b1-late', branchId: 'b-1', checkInAt: new Date('2026-12-28T07:15:00.000Z') },
      { id: 'b2-early', branchId: 'b-2', checkInAt: new Date('2026-12-28T03:00:00.000Z') },
    ];

    const map = pickLatestAttendanceByBranch(rows);
    expect(map.size).toBe(2);
    expect(map.get('b-1')?.id).toBe('b1-late');
    expect(map.get('b-2')?.id).toBe('b2-late');
  });
});
