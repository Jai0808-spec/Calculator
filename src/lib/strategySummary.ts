import { getExternalCashFlows } from "../engine/ledger";
import { cagr } from "../engine/metrics/cagr";
import { xirr } from "../engine/metrics/xirr";
import { simulate } from "../engine/simulator";
import type { PortfolioConfig } from "../engine/types";
import { diffDays } from "./dates";

export interface StrategySummary {
  key: string;
  title: string;
  initialAmount: number;
  totalProfit: number;
  finalValue: number;
  absoluteReturnPct: number;
  cagr: number;
  xirr: number | null;
}

export function summarizeStrategy(key: string, title: string, config: PortfolioConfig): StrategySummary {
  const result = simulate(config);
  const days = diffDays(config.startDate, config.endDate);
  let xirrValue: number | null = null;
  try {
    xirrValue = xirr(getExternalCashFlows(result.ledger));
  } catch {
    xirrValue = null;
  }
  // Matches StrategyPanel's display: total wealth (initial + all profit ever
  // generated), not the narrower internal mark-to-model value.
  const totalWealth = config.initialCapital + result.totalProfit;
  return {
    key,
    title,
    initialAmount: config.initialCapital,
    totalProfit: result.totalProfit,
    finalValue: totalWealth,
    absoluteReturnPct: result.totalCapitalInvested > 0 ? result.totalProfit / result.totalCapitalInvested : 0,
    cagr: cagr(config.initialCapital, totalWealth, days),
    xirr: xirrValue,
  };
}
