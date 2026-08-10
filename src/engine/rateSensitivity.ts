import { diffDays } from "../lib/dates";
import { getExternalCashFlows } from "./ledger";
import { cagr } from "./metrics/cagr";
import { xirr } from "./metrics/xirr";
import { simulate } from "./simulator";
import type { PortfolioConfig } from "./types";

export interface RateSensitivityRow {
  ratePct: number;
  finalPortfolioValue: number;
  totalProfit: number;
  absoluteReturnPct: number;
  cagr: number;
  xirr: number | null;
}

/**
 * Re-runs the simulation with the growth strategy's annual return swapped for
 * each candidate rate, holding everything else fixed — mirrors the client's
 * reference sheet's side-by-side @8%/@10%/@12% "Tentative Returns" comparison,
 * but with a properly computed CAGR and XIRR alongside the simple
 * profit-over-capital ratio (the sheet's own "IRR" column is really that
 * ratio, not a date-discounted IRR — both are exposed here, clearly separate).
 */
export function runRateSensitivity(
  config: PortfolioConfig,
  targetStrategyId: string,
  candidateRates: number[],
): RateSensitivityRow[] {
  if (candidateRates.length === 0) return [];

  const days = diffDays(config.startDate, config.endDate);

  return candidateRates.map((rate) => {
    const strategies = config.strategies.map((s) => (s.id === targetStrategyId ? { ...s, annualReturnPct: rate } : s));
    const variant: PortfolioConfig = { ...config, strategies };
    const sim = simulate(variant);

    let xirrValue: number | null = null;
    try {
      xirrValue = xirr(getExternalCashFlows(sim.ledger));
    } catch {
      xirrValue = null;
    }

    return {
      ratePct: rate,
      finalPortfolioValue: sim.finalPortfolioValue,
      totalProfit: sim.totalProfit,
      absoluteReturnPct: sim.totalCapitalInvested > 0 ? sim.totalProfit / sim.totalCapitalInvested : 0,
      cagr: cagr(config.initialCapital, sim.finalPortfolioValue, days),
      xirr: xirrValue,
    };
  });
}
