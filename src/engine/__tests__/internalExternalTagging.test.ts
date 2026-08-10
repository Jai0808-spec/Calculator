import { describe, expect, it } from "vitest";
import { getExternalCashFlows } from "../ledger";
import { xirr } from "../metrics/xirr";
import { simulate } from "../simulator";
import type { LedgerEntry } from "../types";
import { buildWorkedExampleConfig } from "./fixtures";

describe("internal vs external cash flow tagging", () => {
  it("adding arbitrarily large internal transfer noise does not change XIRR", () => {
    const d0 = new Date("2026-01-01T00:00:00Z");
    const d1 = new Date("2026-06-01T00:00:00Z");
    const dEnd = new Date("2027-01-01T00:00:00Z");

    const base: LedgerEntry[] = [
      { date: d0, description: "init", strategyId: null, tag: "external", cashFlow: -1_000_000, netCashFlow: -1_000_000 },
      { date: dEnd, description: "final", strategyId: null, tag: "external", cashFlow: 1_100_000, netCashFlow: 1_100_000 },
    ];
    const withNoise: LedgerEntry[] = [
      ...base,
      { date: d1, description: "huge internal transfer out", strategyId: "s2", tag: "internal", cashFlow: -50_000_000, netCashFlow: 0 },
      { date: d1, description: "huge internal transfer in", strategyId: "s3", tag: "internal", cashFlow: 50_000_000, netCashFlow: 0 },
    ];

    const rateWithoutNoise = xirr(getExternalCashFlows(base));
    const rateWithNoise = xirr(getExternalCashFlows(withNoise));

    expect(rateWithNoise).toBeCloseTo(rateWithoutNoise, 10);
  });

  it("simulate() never leaks internal batch/leg transfers into the external cash flow series", () => {
    const config = buildWorkedExampleConfig();
    const result = simulate(config);
    const external = getExternalCashFlows(result.ledger);
    const internal = result.ledger.filter((e) => e.tag === "internal");

    // 52 weekly cycles each sweeping a tranche into the growth strategy generate
    // many internal entries — but exactly 2 external entries regardless of how
    // much internal activity occurs.
    expect(internal.length).toBeGreaterThan(10);
    expect(external).toHaveLength(2);
  });
});
