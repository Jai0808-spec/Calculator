import type { CashFlow } from "./xirr";

export type IrrFrequency = "daily" | "weekly" | "monthly" | "quarterly" | "annual";

const PERIODS_PER_YEAR: Record<IrrFrequency, number> = {
  daily: 365,
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  annual: 1,
};

/**
 * Regular-period IRR, computed by bucketing actual cash flows into evenly
 * spaced periods and solving for a periodic rate, then annualizing.
 *
 * This is a LABELED APPROXIMATION: real cash flow dates in this model are
 * irregular (5/10/30/90-day legs), so bucketing them into fixed periods
 * introduces rounding error. XIRR (see xirr.ts) is the methodologically
 * correct metric for irregular dates — surface this function's result to
 * users captioned as an approximation, never as a replacement for XIRR.
 */
export function irrApprox(flows: CashFlow[], frequency: IrrFrequency): number {
  const sorted = [...flows].sort((a, b) => a.date.getTime() - b.date.getTime());
  if (sorted.length < 2) throw new Error("IRR requires at least two cash flows");

  const periodsPerYear = PERIODS_PER_YEAR[frequency];
  const periodLengthMs = (365 * 24 * 60 * 60 * 1000) / periodsPerYear;
  const t0 = sorted[0].date.getTime();

  const buckets = new Map<number, number>();
  for (const f of sorted) {
    const idx = Math.round((f.date.getTime() - t0) / periodLengthMs);
    buckets.set(idx, (buckets.get(idx) ?? 0) + f.amount);
  }
  const indices = [...buckets.keys()].sort((a, b) => a - b);
  const values = indices.map((i) => buckets.get(i)!);
  const base = indices[0];

  let rate = 0.05 / periodsPerYear;
  for (let iter = 0; iter < 200; iter++) {
    let npv = 0;
    let dnpv = 0;
    for (let k = 0; k < indices.length; k++) {
      const n = indices[k] - base;
      npv += values[k] / Math.pow(1 + rate, n);
      if (n > 0) dnpv -= (n * values[k]) / Math.pow(1 + rate, n + 1);
    }
    if (Math.abs(dnpv) < 1e-12) break;
    const next = rate - npv / dnpv;
    if (!isFinite(next)) break;
    if (Math.abs(next - rate) < 1e-10) {
      rate = next;
      break;
    }
    rate = next;
  }
  return Math.pow(1 + rate, periodsPerYear) - 1;
}
