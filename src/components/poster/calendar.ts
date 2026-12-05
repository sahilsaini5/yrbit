/* Calendar maths for the 2026 grid. Pure, so it is unit-tested. */
import { YEAR } from '@/lib/year';

export const DAY_MS = 86_400_000;
export const JAN1 = Date.UTC(YEAR, 0, 1);
export const JAN1_WD = new Date(JAN1).getUTCDay(); // 2026-01-01 is a Thursday (4)
export const DAYS_IN_YEAR = 365;

export const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WDS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

/** Day of the year (0 = Jan 1) for a "YYYY-MM-DD" date. */
export const dayIndex = (date: string): number => Math.round((Date.parse(`${date}T00:00:00Z`) - JAN1) / DAY_MS);
const dateOf = (i: number): Date => new Date(JAN1 + i * DAY_MS);

/** "03 MAR" */
export const fmtDay = (i: number): string => {
  const d = dateOf(i);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MON[d.getUTCMonth()]}`;
};
/** "TUE 03 MAR" */
export const fmtDayWithWeekday = (i: number): string => `${WDS[dateOf(i).getUTCDay()]} ${fmtDay(i)}`;
export const monthOf = (i: number): number => dateOf(i).getUTCMonth();
export const monthStart = (m: number): number => Math.round((Date.UTC(YEAR, m, 1) - JAN1) / DAY_MS);

/**
 * The year is printed as two plates: I. = week columns 0–25 (Jan–Jun), II. = 26–52 (Jul–Dec).
 * Weeks start on Sunday, as on GitHub.
 */
export const GRID = { x: 252, pitch: 28, cell: 22, top: [594, 850], split: 26 } as const;

export interface CellPos {
  x: number;
  y: number;
  half: 0 | 1;
  col: number;
  row: number;
}

export function cellPos(i: number): CellPos {
  const k = i + JAN1_WD;
  const col = Math.floor(k / 7);
  const row = k % 7;
  const half = col < GRID.split ? 0 : 1;
  const c = col - half * GRID.split;
  return { x: GRID.x + c * GRID.pitch, y: GRID.top[half] + row * GRID.pitch, half, col, row };
}

/** Grid column where a month's label goes: its first full week, so labels never sit over the previous month. */
export function monthLabelColumn(m: number): number {
  const start = monthStart(m);
  const { row } = cellPos(start);
  return Math.floor((start + JAN1_WD + (row ? 7 - row : 0)) / 7);
}
