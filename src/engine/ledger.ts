import type { CashFlow } from "./metrics/xirr";
import type { LedgerEntry } from "./types";

/**
 * Extracts the client's genuine external cash flow series from the ledger.
 * Internal strategy-to-strategy transfers are excluded by construction —
 * this is what portfolio-level XIRR/IRR must be computed on, never the full ledger.
 */
export function getExternalCashFlows(ledger: LedgerEntry[]): CashFlow[] {
  return ledger
    .filter((e) => e.tag === "external")
    .map((e) => ({ date: e.date, amount: e.cashFlow ?? e.netCashFlow }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export function sortLedger(ledger: LedgerEntry[]): LedgerEntry[] {
  return [...ledger].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Cumulative profit series (internal + external profit entries), for charting. */
export function cumulativeProfitSeries(ledger: LedgerEntry[]): { date: Date; cumulativeProfit: number }[] {
  const sorted = sortLedger(ledger);
  let running = 0;
  return sorted
    .filter((e) => typeof e.profit === "number" && e.profit !== 0)
    .map((e) => {
      running += e.profit ?? 0;
      return { date: e.date, cumulativeProfit: running };
    });
}
