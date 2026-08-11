import { useMemo } from "react";
import { getExternalCashFlows } from "../engine/ledger";
import { cagr } from "../engine/metrics/cagr";
import { xirr } from "../engine/metrics/xirr";
import { simulate } from "../engine/simulator";
import type { StrategyConfig } from "../engine/types";
import { diffDays } from "../lib/dates";
import { formatDate, formatINR, formatPct } from "../lib/format";
import { buildConfig, type PanelState, type SharedSettings } from "../lib/strategyPresets";
import { LedgerTable } from "./LedgerTable";
import { NumberInput } from "./NumberInput";

interface StrategyPanelProps {
  title: string;
  description: string;
  shared: SharedSettings;
  panel: PanelState;
  onPanelChange: (panel: PanelState) => void;
  showYears?: boolean;
  colorIndex: number;
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="metric-card">
      <div className="metric-card__label">{label}</div>
      <div className="metric-card__value">{value}</div>
      {sub && <div className="metric-card__sub">{sub}</div>}
    </div>
  );
}

export function StrategyPanel({ title, description, shared, panel, onPanelChange, showYears, colorIndex }: StrategyPanelProps) {
  const principal = panel.strategies[0];
  const destinations = panel.strategies.slice(1);
  const allocations = panel.growthAllocations;
  const config = useMemo(() => buildConfig(shared, panel), [shared, panel]);
  const totalSplitPct = allocations.reduce((sum, a) => sum + a.splitPct, 0);

  const result = useMemo(() => simulate(config), [config]);
  const days = useMemo(() => diffDays(config.startDate, config.endDate), [config]);
  // "Final Portfolio Value" shown to the client is total wealth — initial
  // capital plus every rupee of profit ever generated, whether it's still
  // invested or was already paid out to the client along the way. This is
  // deliberately different from result.finalPortfolioValue, which is the
  // narrower "value of what's still invested" mark used internally to keep
  // the external cash-flow series (and therefore XIRR) correct — using the
  // total-wealth figure there would double-count profit already distributed.
  const totalWealth = config.initialCapital + result.totalProfit;
  const cagrValue = useMemo(() => cagr(config.initialCapital, totalWealth, days), [config, totalWealth, days]);
  const xirrValue = useMemo(() => {
    try {
      return xirr(getExternalCashFlows(result.ledger));
    } catch {
      return null;
    }
  }, [result]);
  const absoluteReturn = result.totalCapitalInvested > 0 ? result.totalProfit / result.totalCapitalInvested : 0;

  const patchPrincipal = (patch: Partial<StrategyConfig>) => {
    const strategies = panel.strategies.slice();
    strategies[0] = { ...strategies[0], ...patch };
    onPanelChange({ ...panel, strategies });
  };
  const patchDestination = (index: number, patch: Partial<StrategyConfig>) => {
    const strategies = panel.strategies.slice();
    strategies[index + 1] = { ...strategies[index + 1], ...patch };
    onPanelChange({ ...panel, strategies });
  };
  const patchAllocationSplit = (index: number, splitPct: number) => {
    const growthAllocations = allocations.slice();
    growthAllocations[index] = { ...growthAllocations[index], splitPct };
    onPanelChange({ ...panel, growthAllocations });
  };
  // No clamping here — the field is free to sit at 0 or blank mid-edit;
  // buildConfig() is what enforces a safe minimum before anything is simulated.
  const patchYears = (years: number) => onPanelChange({ ...panel, years });

  return (
    <section className={`strategy-panel strategy-panel--color-${colorIndex}`}>
      <div className="strategy-panel__header">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      <div className="strategy-builder">
        <div className="strategy-card">
          <div className="strategy-card__header">
            <span className="strategy-card__badge">Base / Principal Anchor</span>
          </div>
          <div className="strategy-card__grid">
            <label>
              Name
              <input type="text" value={principal.name} onChange={(e) => patchPrincipal({ name: e.target.value })} />
            </label>
            <label>
              Annual return %
              <NumberInput
                step="0.01"
                value={Number((principal.annualReturnPct * 100).toFixed(6))}
                onChange={(v) => patchPrincipal({ annualReturnPct: v / 100 })}
              />
            </label>
            <label>
              Active days per cycle
              <NumberInput min={1} value={principal.investmentDays} onChange={(v) => patchPrincipal({ investmentDays: v })} />
            </label>
            {showYears && (
              <label>
                Number of years
                <NumberInput min={1} value={panel.years ?? 1} onChange={patchYears} />
              </label>
            )}
          </div>
        </div>

        {destinations.map((dest, i) => (
          <div className="strategy-card" key={dest.id}>
            <div className="strategy-card__header">
              <span className="strategy-card__badge">Growth Destination {destinations.length > 1 ? i + 1 : ""}</span>
            </div>
            <div className="strategy-card__grid">
              <label>
                Name
                <input type="text" value={dest.name} onChange={(e) => patchDestination(i, { name: e.target.value })} />
              </label>
              <label>
                Return % p.a.
                <NumberInput
                  step="0.01"
                  value={Number((dest.annualReturnPct * 100).toFixed(6))}
                  onChange={(v) => patchDestination(i, { annualReturnPct: v / 100 })}
                />
              </label>
              {destinations.length > 1 && (
                <label>
                  Split of profit (%)
                  <NumberInput
                    min={0}
                    max={100}
                    step="1"
                    value={Math.round((allocations[i]?.splitPct ?? 0) * 100)}
                    onChange={(v) => patchAllocationSplit(i, v / 100)}
                  />
                </label>
              )}
            </div>
          </div>
        ))}
        {destinations.length > 1 && (
          <p className="strategy-card__note">
            {formatPct(totalSplitPct, 0)} of every cycle's profit allocated across destinations
            {totalSplitPct < 0.999
              ? " — the unallocated remainder is paid straight out to the client each cycle."
              : "."}
            {showYears && ` Horizon ends ${formatDate(config.endDate)}.`}
          </p>
        )}
      </div>

      <div className="metric-grid">
        <MetricCard label="Initial Amount" value={formatINR(config.initialCapital)} />
        <MetricCard label="Total Profit" value={formatINR(result.totalProfit)} />
        <MetricCard label="Final Portfolio Value" value={formatINR(totalWealth)} />
        <MetricCard label="Absolute Return" value={formatPct(absoluteReturn)} />
        <MetricCard label="CAGR" value={formatPct(cagrValue)} sub="Point-to-point growth rate" />
        <MetricCard
          label="XIRR"
          value={xirrValue !== null ? formatPct(xirrValue) : "—"}
          sub="Client's true annualised return"
        />
      </div>

      <LedgerTable ledger={result.ledger} strategies={config.strategies} />
    </section>
  );
}
