import type { RateSensitivityRow } from "../engine/rateSensitivity";
import { formatINR, formatPct } from "../lib/format";

interface RateSensitivityTableProps {
  rows: RateSensitivityRow[];
  growthStrategyName: string;
}

export function RateSensitivityTable({ rows, growthStrategyName }: RateSensitivityTableProps) {
  return (
    <div className="scenario-comparison">
      <h3>Rate Sensitivity — {growthStrategyName}</h3>
      <p className="methodology-note" style={{ marginBottom: 12 }}>
        Same weekly Liquid Fund schedule, re-evaluated at each candidate {growthStrategyName} rate — mirrors the
        reference model's @8%/@10%/@12% comparison. <strong>Absolute Return</strong> is Total Profit ÷ Initial
        Capital (a simple ratio); <strong>XIRR</strong> is the properly date-discounted true annualised return.
      </p>
      <div className="ledger-table-scroll">
        <table className="strategy-table">
          <thead>
            <tr>
              <th>Rate</th>
              <th>Final Value</th>
              <th>Total Profit</th>
              <th>Absolute Return</th>
              <th>CAGR</th>
              <th>XIRR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.ratePct}>
                <td>
                  <strong>{formatPct(row.ratePct, 0)}</strong>
                </td>
                <td>{formatINR(row.finalPortfolioValue)}</td>
                <td>{formatINR(row.totalProfit)}</td>
                <td>{formatPct(row.absoluteReturnPct)}</td>
                <td>{formatPct(row.cagr)}</td>
                <td>{row.xirr !== null ? formatPct(row.xirr) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
