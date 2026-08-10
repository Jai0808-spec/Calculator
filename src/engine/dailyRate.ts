import type { AccrualMethod, DailyRateMethod } from "./types";

/**
 * Converts an annual rate into a daily rate.
 * simple:      annualRate / 365
 * compounded:  (1 + annualRate)^(1/365) - 1
 */
export function dailyRate(annualReturnPct: number, method: DailyRateMethod): number {
  if (method === "simple") return annualReturnPct / 365;
  return Math.pow(1 + annualReturnPct, 1 / 365) - 1;
}

/**
 * Return multiplier (as a decimal, e.g. 0.02 = 2%) generated over `days` days.
 * simple:   dailyRate * days
 * compound: (1 + dailyRate)^days - 1
 */
export function periodReturnMultiplier(
  annualReturnPct: number,
  days: number,
  dailyRateMethod: DailyRateMethod,
  accrualMethod: AccrualMethod,
): number {
  const r = dailyRate(annualReturnPct, dailyRateMethod);
  if (accrualMethod === "simple") return r * days;
  return Math.pow(1 + r, days) - 1;
}

export interface AccrualResult {
  returnMultiplier: number;
  profit: number;
  finalValue: number;
}

/** Applies a strategy's rate/methodology to `capital` held for `days` days. */
export function accrueCapital(
  capital: number,
  annualReturnPct: number,
  days: number,
  dailyRateMethod: DailyRateMethod,
  accrualMethod: AccrualMethod,
): AccrualResult {
  const returnMultiplier = periodReturnMultiplier(annualReturnPct, days, dailyRateMethod, accrualMethod);
  const profit = capital * returnMultiplier;
  return { returnMultiplier, profit, finalValue: capital + profit };
}
