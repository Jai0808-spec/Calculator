// Core domain types for the multi-strategy investment engine.
// Rates are stored as decimals (0.05 = 5%), never as raw percentages.
// Currency throughout is INR.

export type DailyRateMethod = "simple" | "compounded";
export type AccrualMethod = "simple" | "compound";

// Drives how a strategy's own return is realized/paid out over time,
// per the client's "Investment Strategy excel.xlsx" methodology legend.
export type AssetClass = "liquid" | "equity" | "bonds" | "pms" | "aif" | "selfCompound";

export type PayoutFrequency = "continuous" | "quarterly" | "annual";

export function payoutFrequencyFor(assetClass: AssetClass): PayoutFrequency {
  switch (assetClass) {
    case "bonds":
    case "aif":
      return "quarterly";
    case "pms":
      return "annual";
    default:
      // liquid / equity / selfCompound: profit realizes at the end of each
      // leg/cycle, in step with whatever cadence drives that leg (daily/weekly).
      return "continuous";
  }
}

export type FeeBasis = "profit" | "capital";
export type TaxBasis = "profit";
export type TaxPayment = "internal" | "external";

export interface StrategyConfig {
  id: string;
  name: string;
  /** Decimal, e.g. 0.05 for 5% p.a. */
  annualReturnPct: number;
  dailyRateMethod: DailyRateMethod;
  accrualMethod: AccrualMethod;
  assetClass: AssetClass;
  /**
   * Nominal holding period in days for one cycle in this strategy. Only
   * meaningful for the principal/anchor strategy (its recurring cycle length,
   * e.g. 5 active days) — the growth strategy's actual holding period per
   * tranche is derived (days remaining until the horizon end date), per
   * INVESTMENT CACULATOR.xlsx, so this field is ignored for it.
   */
  investmentDays: number;
  /**
   * Candidate annual rates to evaluate side-by-side against this strategy's
   * own annualReturnPct — mirrors the client's reference sheet's @8%/@10%/@12%
   * comparison. Only meaningful for the growth strategy.
   */
  sensitivityRates?: number[];
  feePct?: number;
  feeBasis?: FeeBasis;
  taxPct?: number;
  taxBasis?: TaxBasis;
  /** internal = netted from proceeds before reinvestment; external = a real client cash outflow. */
  taxPayment?: TaxPayment;
}

export interface CycleConfig {
  /** The strategy this recurring cycle runs in (e.g. the Liquid Fund). */
  strategyId: string;
  /** Real, return-generating days within one cycle (e.g. 5). */
  activeDaysPerCycle: number;
  /** Total calendar days per cycle (e.g. 7 for weekly). */
  cycleLengthDays: number;
  /** Informational cap / target — actual cycle count is bounded by the horizon. */
  cyclesPerYear: number;
  /** Return earned on idle (non-active) days within a cycle. Confirmed default: 0. */
  idleReturnPct: number;
}

export interface GrowthAllocation {
  strategyId: string;
  /** Fraction (decimal, e.g. 0.5 for 50%) of every cycle's profit tranche swept to this destination. */
  splitPct: number;
}

export interface ReinvestmentPolicy {
  /** Strategy the principal is anchored in; principal itself never leaves it. */
  principalStrategyId: string;
  /**
   * Destinations for the principal strategy's profit: every single cycle,
   * each destination receives `splitPct` of that cycle's profit tranche
   * (splitPct values need not sum to 100% — any unallocated remainder is
   * paid straight out to the client for that cycle instead). Each destination
   * holds its share from the day it's generated straight through to the
   * horizon's end date (declining holding period per tranche — matches
   * INVESTMENT CACULATOR.xlsx exactly for the single-destination, 100% case:
   * no intermediate legs). Omit entirely for "no reinvestment" — every
   * cycle's profit is then paid out to the client directly instead.
   */
  growthAllocations?: GrowthAllocation[];
}

export type CashFlowTag = "external" | "internal";

export interface LedgerEntry {
  date: Date;
  description: string;
  strategyId: string | null;
  tag: CashFlowTag;
  /** Signed client-level cash flow — only meaningful (and always set) on 'external' entries. */
  cashFlow?: number;
  investment?: number;
  withdrawal?: number;
  profit?: number;
  fee?: number;
  tax?: number;
  netCashFlow: number;
  /** Human-readable methodology used, e.g. "5% p.a., compounded daily, 5-day leg". */
  methodologyNote?: string;
}

export interface PortfolioConfig {
  initialCapital: number;
  startDate: Date;
  endDate: Date;
  strategies: StrategyConfig[];
  cycle: CycleConfig;
  reinvestment: ReinvestmentPolicy;
}

export interface StrategyAttribution {
  strategyId: string;
  strategyName: string;
  capitalDeployed: number;
  profit: number;
  contributionPct: number;
}

export interface SimulationResult {
  config: PortfolioConfig;
  ledger: LedgerEntry[];
  finalPortfolioValue: number;
  totalCapitalInvested: number;
  totalProfit: number;
  attribution: StrategyAttribution[];
}
