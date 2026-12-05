import { describe, expect, it } from 'vitest';
import { YEAR, yearRange } from './year';

describe('yearRange', () => {
  it('runs from Jan 1 to now during the year', () => {
    expect(yearRange(new Date('2026-12-05T15:30:00Z'))).toEqual({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-12-05T15:30:00.000Z',
      today: '2026-12-05',
    });
  });

  it('never asks GitHub for more than the year (ranges must be ≤ 1 year)', () => {
    const r = yearRange(new Date('2027-06-01T00:00:00Z'));
    expect(r.to).toBe('2026-12-31T23:59:59.000Z');
    expect(r.today).toBe('2026-12-31');
  });

  it('is pinned to 2026', () => {
    expect(YEAR).toBe(2026);
  });
});
