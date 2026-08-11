import type { SharedSettings } from "../lib/strategyPresets";
import { deriveEndDate } from "../lib/dates";
import { formatDate, fromDateInputValue, toDateInputValue } from "../lib/format";
import { numberToIndianWords } from "../lib/numberWords";
import { NumberInput } from "./NumberInput";

interface GlobalSettingsPanelProps {
  shared: SharedSettings;
  onChange: (shared: SharedSettings) => void;
}

export function GlobalSettingsPanel({ shared, onChange }: GlobalSettingsPanelProps) {
  const baselineEndDate = deriveEndDate(shared.startDate, Math.max(1, shared.cyclesPerYear), shared.cycleLengthDays);

  return (
    <div className="panel">
      <h2>Investment Assumptions</h2>
      <p className="strategy-card__note" style={{ marginBottom: 12 }}>
        Shared across all four strategies below, so they're compared on equal footing.
      </p>
      <div className="global-settings-grid">
        <label>
          Initial amount (₹)
          <NumberInput value={shared.initialCapital} onChange={(v) => onChange({ ...shared, initialCapital: v })} />
        </label>
        <p className="amount-in-words">{numberToIndianWords(shared.initialCapital)}</p>

        <label>
          Start date
          <input
            type="date"
            value={toDateInputValue(shared.startDate)}
            onChange={(e) => onChange({ ...shared, startDate: fromDateInputValue(e.target.value) })}
          />
        </label>
        <label>
          Cycles per year
          <NumberInput min={1} value={shared.cyclesPerYear} onChange={(v) => onChange({ ...shared, cyclesPerYear: v })} />
        </label>
        <label>
          End date (1-year baseline)
          <input type="text" value={formatDate(baselineEndDate)} disabled title="Strategy 4 extends this over its own number of years" />
        </label>
      </div>
    </div>
  );
}
