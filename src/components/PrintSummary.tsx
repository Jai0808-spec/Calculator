import type { StrategySummary } from "../lib/strategySummary";
import { formatINR, formatPct } from "../lib/format";
import { StrategyComparisonTable } from "./StrategyComparisonTable";

interface PrintSummaryProps {
  initialCapital: number;
  summaries: StrategySummary[];
}

/**
 * Print-only report: hidden on screen, shown only via @media print when the
 * single "Export Report" button triggers window.print(). Deliberately
 * separate from the live editable panels — this is a curated client-facing
 * summary (initial amount, each strategy's returns/metrics, and the
 * comparison table), not a dump of every input field and ledger row.
 */
export function PrintSummary({ initialCapital, summaries }: PrintSummaryProps) {
  return (
    <div className="print-summary">
      <h1>Multi-Strategy Investment Return Summary</h1>
      <p className="print-summary__initial">Initial Amount: {formatINR(initialCapital)}</p>

      {summaries.map((s, i) => (
        <div key={s.key} className={`print-summary__strategy strategy-panel--color-${i}`}>
          <h2>{s.title}</h2>
          <div className="metric-grid">
            <div className="metric-card">
              <div className="metric-card__label">Total Profit</div>
              <div className="metric-card__value">{formatINR(s.totalProfit)}</div>
            </div>
            <div className="metric-card">
              <div className="metric-card__label">Final Portfolio Value</div>
              <div className="metric-card__value">{formatINR(s.finalValue)}</div>
            </div>
            <div className="metric-card">
              <div className="metric-card__label">Absolute Return</div>
              <div className="metric-card__value">{formatPct(s.absoluteReturnPct)}</div>
            </div>
            <div className="metric-card">
              <div className="metric-card__label">CAGR</div>
              <div className="metric-card__value">{formatPct(s.cagr)}</div>
            </div>
            <div className="metric-card">
              <div className="metric-card__label">XIRR</div>
              <div className="metric-card__value">{s.xirr !== null ? formatPct(s.xirr) : "—"}</div>
            </div>
          </div>
        </div>
      ))}

      <StrategyComparisonTable rows={summaries} />
    </div>
  );
}
