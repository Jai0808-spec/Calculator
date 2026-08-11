import { useMemo, useState } from "react";
import "./App.css";
import { GlobalSettingsPanel } from "./components/GlobalSettingsPanel";
import { PieChartsPanel } from "./components/PieChartsPanel";
import { PrintSummary } from "./components/PrintSummary";
import { StrategyComparisonTable } from "./components/StrategyComparisonTable";
import { StrategyPanel } from "./components/StrategyPanel";
import {
  buildConfig,
  buildSharedSettings,
  buildStrategy1Panel,
  buildStrategy2Panel,
  buildStrategy3Panel,
  buildStrategy4Panel,
  type PanelState,
} from "./lib/strategyPresets";
import { summarizeStrategy } from "./lib/strategySummary";

const PANEL_DEFS = [
  {
    key: "strategy1",
    title: "Strategy 1: Liquid Fund (direct payout)",
    description: "Invest in a Liquid Fund and take the profit out directly every cycle — nothing is reinvested.",
    showYears: false,
  },
  {
    key: "strategy2",
    title: "Strategy 2: Liquid Fund → Equity",
    description: "Invest in a Liquid Fund; each week's profit is swept straight into Equity and held to year-end.",
    showYears: false,
  },
  {
    key: "strategy3",
    title: "Strategy 3: Liquid Fund → Equity + Bonds",
    description: "Same as Strategy 2, plus a Bonds destination — each week's profit is split between the two by week count.",
    showYears: false,
  },
  {
    key: "strategy4",
    title: "Strategy 4: Multi-Year Liquid Fund → Equity + Bonds + AIF",
    description:
      "Liquid Fund runs for several years; profit is deployed across Equity, Bonds, and AIF, allocated by number of weeks in each.",
    showYears: true,
  },
] as const;

function App() {
  const [shared, setShared] = useState(buildSharedSettings());
  const [panels, setPanels] = useState<Record<string, PanelState>>({
    strategy1: buildStrategy1Panel(),
    strategy2: buildStrategy2Panel(),
    strategy3: buildStrategy3Panel(),
    strategy4: buildStrategy4Panel(),
  });

  const summaries = useMemo(
    () => PANEL_DEFS.map((p) => summarizeStrategy(p.key, p.title, buildConfig(shared, panels[p.key]))),
    [shared, panels],
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <div className="app-header__title">
            <svg
              className="app-header__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="4" y="2.5" width="16" height="19" rx="2.5" />
              <rect x="7" y="5.5" width="10" height="4" rx="0.75" />
              <circle cx="7.75" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="12" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="16.25" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="7.75" cy="17.25" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="12" cy="17.25" r="0.9" fill="currentColor" stroke="none" />
              <circle cx="16.25" cy="17.25" r="0.9" fill="currentColor" stroke="none" />
            </svg>
            <div>
              <h1>Multi-Strategy Investment Return Calculator</h1>
              <p>Model a client's capital across four reinvestment structures, with an auditable, XIRR-correct dashboard.</p>
            </div>
          </div>
          <img src="/logo.webp" alt="Finoptic Capital Services" className="app-header__logo" />
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar">
          <GlobalSettingsPanel shared={shared} onChange={setShared} />
        </aside>

        <main className="app-main">
          {PANEL_DEFS.map((p, i) => (
            <StrategyPanel
              key={p.key}
              title={p.title}
              description={p.description}
              shared={shared}
              panel={panels[p.key]}
              showYears={p.showYears}
              colorIndex={i}
              onPanelChange={(next) => setPanels((c) => ({ ...c, [p.key]: next }))}
            />
          ))}

          <StrategyComparisonTable rows={summaries} />

          <PieChartsPanel shared={shared} panels={PANEL_DEFS.map((p) => ({ key: p.key, title: p.title, panel: panels[p.key] }))} />
        </main>
      </div>

      <PrintSummary initialCapital={shared.initialCapital} summaries={summaries} />

      <button type="button" className="export-report-btn" onClick={() => window.print()}>
        Export Report
      </button>
    </div>
  );
}

export default App;
