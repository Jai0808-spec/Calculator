import { accrueCapital } from "./dailyRate";
import { addDays, diffDays, isAfter } from "../lib/dates";
import { buildAttribution } from "./metrics/attribution";
import type { LedgerEntry, PortfolioConfig, SimulationResult, StrategyConfig } from "./types";

function methodologyNote(strategy: StrategyConfig, days: number): string {
  return `${(strategy.annualReturnPct * 100).toFixed(2)}% p.a., ${strategy.dailyRateMethod} daily rate, ${strategy.accrualMethod} accrual over ${days} day(s)`;
}

/**
 * Runs the full portfolio simulation, matching the client's reference model
 * (INVESTMENT CACULATOR.xlsx) exactly for the single-destination, 100%-split
 * case: the anchor strategy's principal stays parked and cycles indefinitely
 * (e.g. weekly); every cycle's profit is skimmed off as a fixed-size tranche
 * and split by percentage (reinvestment.growthAllocations[].splitPct) across
 * one or more growth destinations, each portion swept directly in, where it
 * sits from the day it's generated straight through to the horizon's end
 * date — a declining holding period per tranche. There are no intermediate
 * legs, and the same split applies to every cycle.
 *
 * Any portion of a cycle's profit not covered by the splits (splitPct values
 * need not sum to 100%) is paid out to the client directly instead — this is
 * also what happens to the whole tranche when growthAllocations is empty
 * (models "no reinvestment").
 */
export function simulate(config: PortfolioConfig): SimulationResult {
  const { initialCapital, startDate, endDate, strategies, cycle, reinvestment } = config;
  const strategyById = new Map(strategies.map((s) => [s.id, s]));
  const principalStrategy = strategyById.get(reinvestment.principalStrategyId);
  if (!principalStrategy) throw new Error(`Unknown principal strategy: ${reinvestment.principalStrategyId}`);
  const allocations = reinvestment.growthAllocations ?? [];

  const ledger: LedgerEntry[] = [];

  ledger.push({
    date: startDate,
    description: "Initial client investment",
    strategyId: null,
    tag: "external",
    cashFlow: -initialCapital,
    investment: initialCapital,
    netCashFlow: -initialCapital,
  });
  ledger.push({
    date: startDate,
    description: `${principalStrategy.name}: principal deployed`,
    strategyId: principalStrategy.id,
    tag: "internal",
    investment: initialCapital,
    netCashFlow: 0,
  });

  let totalGrowthTrancheValue = 0; // tranche principal + its growth profit, summed across all weeks
  let totalProfit = 0; // every profit rupee ever generated, reinvested or distributed

  // Cycle scheduling is week-index based (matches INVESTMENT CACULATOR.xlsx
  // exactly): cycle k ends at startDate + k*cycleLengthDays, and "days held"
  // in the growth strategy counts down from that clean cycle boundary — not
  // from the sub-cycle date the active-day profit calculation lands on. The
  // tranche AMOUNT still uses activeDaysPerCycle; only the timing/dating uses
  // the full cycle length. The loop runs at most cyclesPerYear cycles, and
  // stops early if a cycle would run past the configured end date.
  for (let week = 1; week <= cycle.cyclesPerYear; week++) {
    const cycleEndDate = addDays(startDate, week * cycle.cycleLengthDays);
    if (isAfter(cycleEndDate, endDate)) break;

    const { profit: tranche } = accrueCapital(
      initialCapital,
      principalStrategy.annualReturnPct,
      cycle.activeDaysPerCycle,
      principalStrategy.dailyRateMethod,
      principalStrategy.accrualMethod,
    );

    ledger.push({
      date: cycleEndDate,
      description: `${principalStrategy.name}: week ${week} cycle profit realized`,
      strategyId: principalStrategy.id,
      tag: "internal",
      profit: tranche,
      netCashFlow: 0,
      methodologyNote: `${methodologyNote(principalStrategy, cycle.activeDaysPerCycle)}; idle days earn ${(cycle.idleReturnPct * 100).toFixed(2)}%`,
    });
    totalProfit += tranche;

    const daysHeld = Math.max(0, diffDays(cycleEndDate, endDate));
    let allocatedSoFar = 0;

    for (const alloc of allocations) {
      const growthStrategy = strategyById.get(alloc.strategyId);
      if (!growthStrategy) continue;
      const portion = tranche * alloc.splitPct;
      if (portion <= 0) continue;
      allocatedSoFar += portion;

      ledger.push({
        date: cycleEndDate,
        description: `Week ${week} tranche (${(alloc.splitPct * 100).toFixed(0)}%) moved into ${growthStrategy.name}`,
        strategyId: growthStrategy.id,
        tag: "internal",
        investment: portion,
        netCashFlow: 0,
      });

      const { profit: growthProfit } = accrueCapital(
        portion,
        growthStrategy.annualReturnPct,
        daysHeld,
        growthStrategy.dailyRateMethod,
        growthStrategy.accrualMethod,
      );

      ledger.push({
        date: endDate,
        description: `Week ${week} tranche: ${growthStrategy.name} return held to year-end (${daysHeld} day(s))`,
        strategyId: growthStrategy.id,
        tag: "internal",
        profit: growthProfit,
        netCashFlow: 0,
        methodologyNote: methodologyNote(growthStrategy, daysHeld),
      });

      totalGrowthTrancheValue += portion + growthProfit;
      totalProfit += growthProfit;
    }

    const unallocated = tranche - allocatedSoFar;
    if (unallocated > 0.0000001) {
      // Portion not covered by any split: paid out to the client immediately.
      ledger.push({
        date: cycleEndDate,
        description: `${principalStrategy.name}: unsplit profit distributed to client`,
        strategyId: null,
        tag: "external",
        cashFlow: unallocated,
        withdrawal: unallocated,
        netCashFlow: unallocated,
      });
    }
  }

  // Final portfolio value = what's still invested at the horizon end date.
  // Profit already distributed to the client along the way isn't "value" any
  // more — it's real cash the client received, captured as external ledger
  // entries above (and correctly reflected in XIRR), not folded back in here.
  const finalPortfolioValue = initialCapital + totalGrowthTrancheValue;

  ledger.push({
    date: endDate,
    description: "Final portfolio value (mark-to-model)",
    strategyId: null,
    tag: "external",
    cashFlow: finalPortfolioValue,
    netCashFlow: finalPortfolioValue,
  });

  ledger.sort((a, b) => a.date.getTime() - b.date.getTime());

  const totalCapitalInvested = initialCapital;
  const attribution = buildAttribution(ledger, strategies, totalProfit);

  return { config, ledger, finalPortfolioValue, totalCapitalInvested, totalProfit, attribution };
}
