import type { GrowthAllocation, PortfolioConfig, StrategyConfig } from "../engine/types";
import { deriveEndDate } from "./dates";

export interface SharedSettings {
  initialCapital: number;
  startDate: Date;
  /** Baseline cycles per year (e.g. 52 for weekly) — Strategy 4 multiplies this by its own years. */
  cyclesPerYear: number;
  cycleLengthDays: number;
}

export interface PanelState {
  strategies: StrategyConfig[]; // [principal, ...growth destinations]
  growthAllocations: GrowthAllocation[];
  /** Only used by the multi-year panel (Strategy 4). */
  years?: number;
}

export function buildSharedSettings(): SharedSettings {
  return {
    initialCapital: 5_000_000_000,
    startDate: new Date("2026-01-01T00:00:00Z"),
    cyclesPerYear: 52,
    cycleLengthDays: 7,
  };
}

/**
 * Merges the shared portfolio-level settings with one panel's strategy-specific
 * state into a runnable config. Defensively clamps years/cyclesPerYear to a
 * sane minimum here (not in the input handlers) — inputs are free to sit at 0
 * or blank while being edited without that ever reaching the simulator.
 */
export function buildConfig(shared: SharedSettings, panel: PanelState): PortfolioConfig {
  const years = Math.max(1, panel.years ?? 1);
  const cyclesPerYear = Math.max(1, shared.cyclesPerYear) * years;
  const principal = panel.strategies[0];
  return {
    initialCapital: shared.initialCapital,
    startDate: shared.startDate,
    endDate: deriveEndDate(shared.startDate, cyclesPerYear, shared.cycleLengthDays),
    strategies: panel.strategies,
    cycle: {
      strategyId: principal.id,
      activeDaysPerCycle: Math.max(1, principal.investmentDays),
      cycleLengthDays: shared.cycleLengthDays,
      cyclesPerYear,
      idleReturnPct: 0,
    },
    reinvestment: { principalStrategyId: principal.id, growthAllocations: panel.growthAllocations },
  };
}

function liquidFund(id: string, rate = 0.06): StrategyConfig {
  return {
    id,
    name: "Liquid Fund",
    annualReturnPct: rate,
    dailyRateMethod: "simple",
    accrualMethod: "simple",
    assetClass: "liquid",
    investmentDays: 5,
  };
}

function growthStrategy(id: string, name: string, assetClass: StrategyConfig["assetClass"], rate: number): StrategyConfig {
  return {
    id,
    name,
    annualReturnPct: rate,
    dailyRateMethod: "simple",
    accrualMethod: "simple",
    assetClass,
    investmentDays: 0,
  };
}

/** Strategy 1: Liquid Fund only — each week's profit is paid straight out, nothing reinvested. */
export function buildStrategy1Panel(): PanelState {
  return { strategies: [liquidFund("s1-liquid")], growthAllocations: [] };
}

/** Strategy 2: Liquid Fund's weekly profit swept directly into Equity (100%), held to year-end. */
export function buildStrategy2Panel(): PanelState {
  return {
    strategies: [liquidFund("s2-liquid"), growthStrategy("s2-equity", "Equity", "equity", 0.08)],
    growthAllocations: [{ strategyId: "s2-equity", splitPct: 1 }],
  };
}

/** Strategy 3: Strategy 2 + a Bonds destination — every week's profit is split by % between Equity and Bonds. */
export function buildStrategy3Panel(): PanelState {
  return {
    strategies: [
      liquidFund("s3-liquid"),
      growthStrategy("s3-equity", "Equity", "equity", 0.08),
      growthStrategy("s3-bonds", "Bonds", "bonds", 0.07),
    ],
    growthAllocations: [
      { strategyId: "s3-equity", splitPct: 0.5 },
      { strategyId: "s3-bonds", splitPct: 0.5 },
    ],
  };
}

/**
 * Strategy 4: multi-year (default 5 years) Liquid Fund; every week's profit
 * is split by % across Equity, Bonds, and AIF, each with its own rate.
 */
export function buildStrategy4Panel(): PanelState {
  return {
    strategies: [
      liquidFund("s4-liquid"),
      growthStrategy("s4-equity", "Equity", "equity", 0.12),
      growthStrategy("s4-bonds", "Bonds", "bonds", 0.08),
      growthStrategy("s4-aif", "AIF", "aif", 0.1),
    ],
    growthAllocations: [
      { strategyId: "s4-equity", splitPct: 0.34 },
      { strategyId: "s4-bonds", splitPct: 0.33 },
      { strategyId: "s4-aif", splitPct: 0.33 },
    ],
    years: 5,
  };
}
