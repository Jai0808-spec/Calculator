const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Actual/365-style integer day difference (b - a), truncated. */
export function diffDays(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function isBefore(a: Date, b: Date): boolean {
  return a.getTime() < b.getTime();
}

export function isAfter(a: Date, b: Date): boolean {
  return a.getTime() > b.getTime();
}

export function minDate(a: Date, b: Date): Date {
  return isBefore(a, b) ? a : b;
}

/**
 * The horizon end date is derived from the cycle schedule, not independently
 * set — it's whatever date N complete cycles land on, matching
 * INVESTMENT CACULATOR.xlsx (52 weeks * 7 days = 364 days, not a full
 * 365-day calendar year).
 */
export function deriveEndDate(startDate: Date, cyclesPerYear: number, cycleLengthDays: number): Date {
  return addDays(startDate, cyclesPerYear * cycleLengthDays);
}
