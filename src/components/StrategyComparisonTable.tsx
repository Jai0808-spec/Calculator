import type { StrategySummary } from "../lib/strategySummary";
import { formatINR, formatPct } from "../lib/format";

interface StrategyComparisonTableProps {
  rows: StrategySummary[];
}

export function StrategyComparisonTable({ rows }: StrategyComparisonTableProps) {
  return (
    <div className="scenario-comparison">
      <h3>Strategy Comparison</h3>
      <div className="ledger-table-scroll">
        <table className="strategy-table">
          <thead>
            <tr>
              <th>Strategy</th>
              <th>Initial Amount</th>
              <th>Total Profit</th>
              <th>Final Value</th>
              <th>Absolute Return</th>
              <th>CAGR</th>
              <th>XIRR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className={`strategy-row-highlight strategy-row-highlight--${i}`}>
                <td>
                  <span className={`strategy-dot strategy-dot--${i}`} />
                  <strong>{r.title}</strong>
                </td>
                <td>{formatINR(r.initialAmount)}</td>
                <td>{formatINR(r.totalProfit)}</td>
                <td>{formatINR(r.finalValue)}</td>
                <td>{formatPct(r.absoluteReturnPct)}</td>
                <td>{formatPct(r.cagr)}</td>
                <td>{r.xirr !== null ? formatPct(r.xirr) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
