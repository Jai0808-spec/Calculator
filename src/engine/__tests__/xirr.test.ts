import { describe, expect, it } from "vitest";
import { xirr } from "../metrics/xirr";

describe("xirr", () => {
  it("recovers ~10% for one outflow and one inflow exactly 365 days apart", () => {
    const d0 = new Date("2026-01-01T00:00:00Z");
    const d1 = new Date("2027-01-01T00:00:00Z");
    const rate = xirr([
      { date: d0, amount: -100000 },
      { date: d1, amount: 110000 },
    ]);
    expect(rate).toBeCloseTo(0.1, 3);
  });

  it("matches the equivalent CAGR when there are no interim external flows", () => {
    const d0 = new Date("2026-01-01T00:00:00Z");
    const days = 90;
    const d1 = new Date(d0.getTime() + days * 24 * 60 * 60 * 1000);
    const finalValue = 100000 * Math.pow(1.08, days / 365);
    const rate = xirr([
      { date: d0, amount: -100000 },
      { date: d1, amount: finalValue },
    ]);
    const expectedCagr = Math.pow(finalValue / 100000, 365 / days) - 1;
    expect(rate).toBeCloseTo(expectedCagr, 6);
  });

  it("throws when all cash flows share the same sign", () => {
    expect(() =>
      xirr([
        { date: new Date("2026-01-01T00:00:00Z"), amount: 100 },
        { date: new Date("2026-02-01T00:00:00Z"), amount: 200 },
      ]),
    ).toThrow();
  });

  it("solves correctly for three irregular flows (mid-period contribution)", () => {
    const flows = [
      { date: new Date("2026-01-01T00:00:00Z"), amount: -100000 },
      { date: new Date("2026-06-01T00:00:00Z"), amount: -50000 },
      { date: new Date("2027-01-01T00:00:00Z"), amount: 170000 },
    ];
    const rate = xirr(flows);
    const t0 = flows[0].date.getTime();
    const MS_PER_YEAR = 365 * 24 * 60 * 60 * 1000;
    const npv = flows.reduce(
      (sum, cf) => sum + cf.amount / Math.pow(1 + rate, (cf.date.getTime() - t0) / MS_PER_YEAR),
      0,
    );
    expect(npv).toBeCloseTo(0, 1);
  });
});
