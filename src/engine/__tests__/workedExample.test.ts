import { describe, expect, it } from "vitest";
import { cagr } from "../metrics/cagr";
import { getExternalCashFlows } from "../ledger";
import { runRateSensitivity } from "../rateSensitivity";
import { xirr } from "../metrics/xirr";
import { simulate } from "../simulator";
import { buildWorkedExampleConfig } from "./fixtures";

// Hand-extracted totals from the client's own reference workbook,
// INVESTMENT CACULATOR.xlsx (₹500,00,00,000 @ 6% Liquid Fund, 5-day/weekly
// cycles, 52 weeks, profit swept directly into Equity held to year-end).
const LIQUID_FUND_TOTAL_PROFIT = 213698630.13698626; // sheet B62
const GROWTH_PROFIT_AT_8_PCT = 8360592.981797711; // sheet E62
const TOTAL_PROFIT_AT_8_PCT = 222059223.11878398; // sheet C65 = B62+E62
const TOTAL_PROFIT_AT_10_PCT = 224149371.3642334; // sheet C66
const TOTAL_PROFIT_AT_12_PCT = 226239519.60968283; // sheet C67
const RATIO_AT_8_PCT = 0.044411844623756795; // sheet D65 = C65/B1
const RATIO_AT_10_PCT = 0.044829874272846681; // sheet D66
const RATIO_AT_12_PCT = 0.045247903921936568; // sheet D67

describe("simulate(): reproduces INVESTMENT CACULATOR.xlsx exactly", () => {
  it("matches the sheet's Liquid Fund and Equity totals at the default 8% growth rate", () => {
    const config = buildWorkedExampleConfig();
    const result = simulate(config);

    const liquidFundProfit = result.attribution.find((a) => a.strategyId === "s1")!.profit;
    const growthProfit = result.attribution.find((a) => a.strategyId === "s2")!.profit;

    expect(liquidFundProfit).toBeCloseTo(LIQUID_FUND_TOTAL_PROFIT, 4);
    expect(growthProfit).toBeCloseTo(GROWTH_PROFIT_AT_8_PCT, 4);
    expect(result.totalProfit).toBeCloseTo(TOTAL_PROFIT_AT_8_PCT, 4);
    expect(result.finalPortfolioValue).toBeCloseTo(config.initialCapital + TOTAL_PROFIT_AT_8_PCT, 4);
  });

  it("matches the sheet's 8/10/12% rate-sensitivity table exactly", () => {
    const config = buildWorkedExampleConfig();
    const rows = runRateSensitivity(config, "s2", [0.08, 0.1, 0.12]);

    expect(rows).toHaveLength(3);
    expect(rows[0].totalProfit).toBeCloseTo(TOTAL_PROFIT_AT_8_PCT, 4);
    expect(rows[0].absoluteReturnPct).toBeCloseTo(RATIO_AT_8_PCT, 8);
    expect(rows[1].totalProfit).toBeCloseTo(TOTAL_PROFIT_AT_10_PCT, 4);
    expect(rows[1].absoluteReturnPct).toBeCloseTo(RATIO_AT_10_PCT, 8);
    expect(rows[2].totalProfit).toBeCloseTo(TOTAL_PROFIT_AT_12_PCT, 4);
    expect(rows[2].absoluteReturnPct).toBeCloseTo(RATIO_AT_12_PCT, 8);
  });

  it("has exactly 52 weekly tranches, the last earning ~0 growth profit (generated at year-end)", () => {
    const config = buildWorkedExampleConfig();
    const result = simulate(config);
    const trancheEntries = result.ledger.filter((e) => e.strategyId === "s1" && typeof e.profit === "number");
    expect(trancheEntries).toHaveLength(52);

    const growthProfitEntries = result.ledger.filter((e) => e.strategyId === "s2" && typeof e.profit === "number");
    const lastWeekGrowthProfit = growthProfitEntries[growthProfitEntries.length - 1].profit!;
    expect(lastWeekGrowthProfit).toBeCloseTo(0, 6);
  });
});

describe("simulate(): single-cycle exact case", () => {
  it("matches hand-calculated profit when the horizon ends exactly at the first cycle boundary", () => {
    const config = buildWorkedExampleConfig({
      endDate: new Date("2026-01-08T00:00:00Z"), // exactly one 7-day cycle
    });
    const result = simulate(config);

    // Sheet's B5: (capital * 6% / 365) * 5 active days.
    const expectedTranche = ((5_000_000_000 * 0.06) / 365) * 5;
    expect(result.attribution.find((a) => a.strategyId === "s1")!.profit).toBeCloseTo(expectedTranche, 4);

    // The one tranche is generated exactly at the cycle/horizon boundary, so
    // it holds 0 days in the growth strategy and earns nothing there.
    expect(result.totalProfit).toBeCloseTo(expectedTranche, 4);
    expect(result.finalPortfolioValue).toBeCloseTo(5_000_000_000 + expectedTranche, 4);

    const expectedCagr = cagr(5_000_000_000, result.finalPortfolioValue, 7);
    const external = getExternalCashFlows(result.ledger);
    expect(external).toHaveLength(2);

    const xirrValue = xirr(external);
    // With zero interim external flows, XIRR must equal CAGR exactly.
    expect(xirrValue).toBeCloseTo(expectedCagr, 6);
  });
});

describe("simulate(): full-year worked example sanity", () => {
  it("produces a plausible, internally consistent result across the full confirmed scenario", () => {
    const config = buildWorkedExampleConfig();
    const result = simulate(config);

    expect(result.finalPortfolioValue).toBeGreaterThan(config.initialCapital);
    expect(result.totalProfit).toBeGreaterThan(0);
    expect(Number.isFinite(result.finalPortfolioValue)).toBe(true);

    for (let i = 1; i < result.ledger.length; i++) {
      expect(result.ledger[i].date.getTime()).toBeGreaterThanOrEqual(result.ledger[i - 1].date.getTime());
    }

    const external = getExternalCashFlows(result.ledger);
    expect(external).toHaveLength(2);
    expect(external[0].amount).toBeCloseTo(-config.initialCapital, 6);
    expect(external[1].amount).toBeCloseTo(result.finalPortfolioValue, 6);

    const xirrValue = xirr(external);
    // 6% Liquid Fund blended with 8% Equity on the swept profit only: true
    // annualized return should land close to 6%, well within a 0%-15% band.
    expect(xirrValue).toBeGreaterThan(0);
    expect(xirrValue).toBeLessThan(0.15);

    const attributedProfit = result.attribution.reduce((sum, a) => sum + a.profit, 0);
    expect(attributedProfit).toBeCloseTo(result.totalProfit, 4);
  });
});
