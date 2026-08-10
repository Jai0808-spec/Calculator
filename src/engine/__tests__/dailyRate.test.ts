import { describe, expect, it } from "vitest";
import { accrueCapital, dailyRate, periodReturnMultiplier } from "../dailyRate";

describe("dailyRate", () => {
  it("simple method: annualRate / 365", () => {
    expect(dailyRate(0.05, "simple")).toBeCloseTo(0.05 / 365, 12);
  });

  it("compounded method: (1+annualRate)^(1/365) - 1", () => {
    const expected = Math.pow(1.05, 1 / 365) - 1;
    expect(dailyRate(0.05, "compounded")).toBeCloseTo(expected, 12);
  });
});

describe("periodReturnMultiplier", () => {
  it("simple accrual over N days = dailyRate * N", () => {
    const m = periodReturnMultiplier(0.05, 5, "simple", "simple");
    expect(m).toBeCloseTo((0.05 / 365) * 5, 12);
  });

  it("compound accrual over N days = (1+dailyRate)^N - 1", () => {
    const dr = 0.05 / 365;
    const m = periodReturnMultiplier(0.05, 5, "simple", "compound");
    expect(m).toBeCloseTo(Math.pow(1 + dr, 5) - 1, 12);
  });
});

describe("accrueCapital", () => {
  it("computes profit and final value for the 5-day / 5% / simple case", () => {
    const { profit, finalValue, returnMultiplier } = accrueCapital(1_000_000, 0.05, 5, "simple", "simple");
    expect(profit).toBeCloseTo(250000 / 365, 6);
    expect(finalValue).toBeCloseTo(1_000_000 + 250000 / 365, 6);
    expect(returnMultiplier).toBeCloseTo(250000 / 365 / 1_000_000, 12);
  });

  it("compound accrual grows strictly faster than simple accrual for the same inputs", () => {
    const simpleResult = accrueCapital(1_000_000, 0.08, 60, "compounded", "simple");
    const compoundResult = accrueCapital(1_000_000, 0.08, 60, "compounded", "compound");
    expect(compoundResult.profit).toBeGreaterThan(simpleResult.profit);
  });
});
