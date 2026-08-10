export interface CashFlow {
  date: Date;
  amount: number;
}

const MS_PER_YEAR = 365 * 24 * 60 * 60 * 1000;

function yearFrac(t0: number, date: Date): number {
  return (date.getTime() - t0) / MS_PER_YEAR;
}

function xnpv(rate: number, flows: CashFlow[]): number {
  const t0 = flows[0].date.getTime();
  let sum = 0;
  for (const cf of flows) {
    sum += cf.amount / Math.pow(1 + rate, yearFrac(t0, cf.date));
  }
  return sum;
}

function xnpvDerivative(rate: number, flows: CashFlow[]): number {
  const t0 = flows[0].date.getTime();
  let sum = 0;
  for (const cf of flows) {
    const t = yearFrac(t0, cf.date);
    if (t === 0) continue;
    sum -= (t * cf.amount) / Math.pow(1 + rate, t + 1);
  }
  return sum;
}

/**
 * Solves for the annualized rate that sets NPV of dated cash flows to zero.
 * Uses Newton-Raphson first, falling back to bounded bisection — irregular,
 * multi-flow series can have flat derivatives or (rarely) multiple roots,
 * so Newton-Raphson alone isn't reliable.
 */
export function xirr(flows: CashFlow[], guess = 0.1): number {
  const sorted = [...flows].sort((a, b) => a.date.getTime() - b.date.getTime());
  if (sorted.length < 2) {
    throw new Error("XIRR requires at least two cash flows");
  }
  const hasPositive = sorted.some((f) => f.amount > 0);
  const hasNegative = sorted.some((f) => f.amount < 0);
  if (!hasPositive || !hasNegative) {
    throw new Error("XIRR requires both a positive and a negative cash flow");
  }

  let rate = guess;
  for (let i = 0; i < 100; i++) {
    const f = xnpv(rate, sorted);
    const df = xnpvDerivative(rate, sorted);
    if (Math.abs(df) < 1e-10) break;
    let next = rate - f / df;
    if (!isFinite(next)) break;
    if (next <= -0.999999) next = -0.999999 + 1e-6;
    if (Math.abs(next - rate) < 1e-9) {
      return next;
    }
    rate = next;
  }
  if (Math.abs(xnpv(rate, sorted)) < 1e-4) return rate;

  // Bounded bisection fallback.
  let lo = -0.999999;
  let hi = 10;
  let fLo = xnpv(lo, sorted);
  let fHi = xnpv(hi, sorted);
  if (fLo * fHi > 0) {
    let found = false;
    for (let bound = 20; bound <= 2000; bound *= 2) {
      fHi = xnpv(bound, sorted);
      if (fLo * fHi <= 0) {
        hi = bound;
        found = true;
        break;
      }
    }
    if (!found) {
      throw new Error("XIRR failed to converge: no sign change found in a plausible rate range");
    }
  }
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = xnpv(mid, sorted);
    if (Math.abs(fMid) < 1e-6) return mid;
    if (fLo * fMid < 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}
