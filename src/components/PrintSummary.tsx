import type { SharedSettings } from "../lib/strategyPresets";
import type { StrategySummary } from "../lib/strategySummary";
import { deriveEndDate } from "../lib/dates";
import { formatDate, formatINR, formatPct } from "../lib/format";
import { numberToIndianWords } from "../lib/numberWords";
import { StrategyComparisonTable } from "./StrategyComparisonTable";

interface PrintSummaryProps {
  shared: SharedSettings;
  summaries: StrategySummary[];
}

/**
 * Print-only report: hidden on screen, shown only via @media print when the
 * single "Export Report" button triggers window.print(). Page 1 is the
 * assumptions + comparison overview; page 2 breaks out each strategy's own
 * metrics. Deliberately separate from the live editable panels — this is a
 * curated client-facing summary, not a dump of every input field and ledger row.
 */
export function PrintSummary({ shared, summaries }: PrintSummaryProps) {
  const baselineEndDate = deriveEndDate(shared.startDate, shared.cyclesPerYear, shared.cycleLengthDays);

  return (
    <div className="print-summary">
      <h1>Multi-Strategy Investment Return Summary</h1>

      <section className="print-summary__page1">
        <h2 className="print-summary__section-title">Investment Assumptions</h2>
        <div className="metric-grid">
          <div className="metric-card">
            <div className="metric-card__label">Initial Amount</div>
            <div className="metric-card__value">{formatINR(shared.initialCapital)}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card__label">Start Date</div>
            <div className="metric-card__value">{formatDate(shared.startDate)}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card__label">Cycles Per Year</div>
            <div className="metric-card__value">{shared.cyclesPerYear}</div>
          </div>
          <div className="metric-card">
            <div className="metric-card__label">End Date (1-yr baseline)</div>
            <div className="metric-card__value">{formatDate(baselineEndDate)}</div>
          </div>
        </div>
        <p className="print-summary__words">{numberToIndianWords(shared.initialCapital)}</p>

        <StrategyComparisonTable rows={summaries} />
      </section>

      <section className="print-summary__page2">
        <h2 className="print-summary__section-title">Strategy Detail</h2>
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
      </section>
    </div>
  );
}
