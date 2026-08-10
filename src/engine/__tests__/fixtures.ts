import type { CycleConfig, PortfolioConfig, ReinvestmentPolicy, StrategyConfig } from "../types";

/**
 * Mirrors the client's reference model (INVESTMENT CACULATOR.xlsx) exactly:
 * ₹500,00,00,000 in a Liquid Fund at 6% p.a. (simple), 5-day weekly cycles,
 * 52 weeks/year. Each week's profit tranche is swept directly into an Equity
 * growth strategy and held from the day it's generated through to year-end
 * (a declining holding period per tranche, week 52's tranche earning ~0).
 * All rates use simple daily-rate conversion and simple accrual, matching the
 * sheet, so results are hand-verifiable exactly against its own totals:
 *   - Liquid Fund total profit (52 weeks): ₹21,36,98,630.14
 *   - Equity growth profit @8%: ₹83,60,592.98 / @10%: ₹1,04,50,741.23 / @12%: ₹1,25,40,889.47
 */
export function buildWorkedExampleStrategies(): StrategyConfig[] {
  return [
    {
      id: "s1",
      name: "Liquid Fund",
      annualReturnPct: 0.06,
      dailyRateMethod: "simple",
      accrualMethod: "simple",
      assetClass: "liquid",
      investmentDays: 5,
    },
    {
      id: "s2",
      name: "Equity",
      annualReturnPct: 0.08,
      dailyRateMethod: "simple",
      accrualMethod: "simple",
      assetClass: "equity",
      investmentDays: 0,
      sensitivityRates: [0.08, 0.1, 0.12],
    },
  ];
}

export function buildWorkedExampleConfig(overrides: Partial<PortfolioConfig> = {}): PortfolioConfig {
  const strategies = buildWorkedExampleStrategies();
  const cycle: CycleConfig = {
    strategyId: "s1",
    activeDaysPerCycle: 5,
    cycleLengthDays: 7,
    cyclesPerYear: 52,
    idleReturnPct: 0,
  };
  const reinvestment: ReinvestmentPolicy = {
    principalStrategyId: "s1",
    growthAllocations: [{ strategyId: "s2", splitPct: 1 }],
  };
  return {
    initialCapital: 5_000_000_000,
    startDate: new Date("2026-01-01T00:00:00Z"),
    // 52 weeks * 7 days = 364 days from start, matching the sheet's implicit
    // horizon exactly (not a full 365-day calendar year).
    endDate: new Date("2026-12-31T00:00:00Z"),
    strategies,
    cycle,
    reinvestment,
    ...overrides,
  };
}
