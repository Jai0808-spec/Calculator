import { useMemo, useState } from "react";
import type { CashFlowTag, LedgerEntry, StrategyConfig } from "../engine/types";
import { formatDate, formatINR } from "../lib/format";

interface LedgerTableProps {
  ledger: LedgerEntry[];
  strategies: StrategyConfig[];
}

type FilterMode = "all" | CashFlowTag;

export function LedgerTable({ ledger, strategies }: LedgerTableProps) {
  const [filter, setFilter] = useState<FilterMode>("all");
  const strategyName = useMemo(() => {
    const map = new Map(strategies.map((s) => [s.id, s.name]));
    return (id: string | null) => (id ? (map.get(id) ?? id) : "Client Level");
  }, [strategies]);

  const rows = filter === "all" ? ledger : ledger.filter((e) => e.tag === filter);

  return (
    <details className="ledger-table-wrap">
      <summary className="ledger-table__summary">
        Transaction Ledger <span className="ledger-table__summary-count">({ledger.length} entries)</span>
      </summary>

      <div className="ledger-table__controls">
        <div className="ledger-filter">
          <button type="button" className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>
            All ({ledger.length})
          </button>
          <button
            type="button"
            className={filter === "external" ? "active" : ""}
            onClick={() => setFilter("external")}
          >
            External only ({ledger.filter((e) => e.tag === "external").length})
          </button>
          <button
            type="button"
            className={filter === "internal" ? "active" : ""}
            onClick={() => setFilter("internal")}
          >
            Internal only ({ledger.filter((e) => e.tag === "internal").length})
          </button>
        </div>
      </div>
      <div className="ledger-table-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Strategy</th>
              <th>Tag</th>
              <th>Investment</th>
              <th>Withdrawal</th>
              <th>Profit</th>
              <th>Fee</th>
              <th>Tax</th>
              <th>Net Cash Flow</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry, i) => (
              <tr key={i} className={entry.tag === "external" ? "row-external" : "row-internal"}>
                <td>{formatDate(entry.date)}</td>
                <td>{entry.description}</td>
                <td>{strategyName(entry.strategyId)}</td>
                <td>
                  <span className={`tag-badge tag-badge--${entry.tag}`}>{entry.tag}</span>
                </td>
                <td>{entry.investment ? formatINR(entry.investment, true) : ""}</td>
                <td>{entry.withdrawal ? formatINR(entry.withdrawal, true) : ""}</td>
                <td>{entry.profit ? formatINR(entry.profit, true) : ""}</td>
                <td>{entry.fee ? formatINR(entry.fee, true) : ""}</td>
                <td>{entry.tax ? formatINR(entry.tax, true) : ""}</td>
                <td>{formatINR(entry.netCashFlow || entry.cashFlow || 0, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
