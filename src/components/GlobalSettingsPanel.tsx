import type { SharedSettings } from "../lib/strategyPresets";
import { deriveEndDate } from "../lib/dates";
import { formatDate, fromDateInputValue, toDateInputValue } from "../lib/format";
import { numberToIndianWords } from "../lib/numberWords";

interface GlobalSettingsPanelProps {
  shared: SharedSettings;
  onChange: (shared: SharedSettings) => void;
}

export function GlobalSettingsPanel({ shared, onChange }: GlobalSettingsPanelProps) {
  const baselineEndDate = deriveEndDate(shared.startDate, shared.cyclesPerYear, shared.cycleLengthDays);

  return (
    <div className="panel">
      <h2>Portfolio Settings</h2>
      <p className="strategy-card__note" style={{ marginBottom: 12 }}>
        Shared across all four strategies below, so they're compared on equal footing.
      </p>
      <div className="global-settings-grid">
        <label>
          Initial amount (₹)
          <input
            type="number"
            value={shared.initialCapital}
            onChange={(e) => onChange({ ...shared, initialCapital: Number(e.target.value) })}
          />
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
          <input
            type="number"
            min={1}
            value={shared.cyclesPerYear}
            onChange={(e) => onChange({ ...shared, cyclesPerYear: Number(e.target.value) })}
          />
        </label>
        <label>
          End date (1-year baseline)
          <input type="text" value={formatDate(baselineEndDate)} disabled title="Strategy 4 extends this over its own number of years" />
        </label>
      </div>
    </div>
  );
}
