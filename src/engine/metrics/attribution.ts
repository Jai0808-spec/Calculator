import type { LedgerEntry, StrategyAttribution, StrategyConfig } from "../types";

/** Per-strategy realized profit and % contribution to total portfolio profit. */
export function buildAttribution(
  ledger: LedgerEntry[],
  strategies: StrategyConfig[],
  totalProfit: number,
): StrategyAttribution[] {
  const profitByStrategy = new Map<string, number>();
  const investedByStrategy = new Map<string, number>();

  for (const entry of ledger) {
    if (!entry.strategyId) continue;
    if (entry.profit) {
      profitByStrategy.set(entry.strategyId, (profitByStrategy.get(entry.strategyId) ?? 0) + entry.profit);
    }
    if (entry.investment) {
      investedByStrategy.set(entry.strategyId, (investedByStrategy.get(entry.strategyId) ?? 0) + entry.investment);
    }
  }

  return strategies.map((s) => {
    const profit = profitByStrategy.get(s.id) ?? 0;
    return {
      strategyId: s.id,
      strategyName: s.name,
      capitalDeployed: investedByStrategy.get(s.id) ?? 0,
      profit,
      contributionPct: totalProfit !== 0 ? profit / totalProfit : 0,
    };
  });
}
