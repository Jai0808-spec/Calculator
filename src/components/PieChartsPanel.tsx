import { simulate } from "../engine/simulator";
import { buildConfig, type PanelState, type SharedSettings } from "../lib/strategyPresets";
import { PieChart } from "./PieChart";

const CATEGORICAL_COLORS = [
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
];

interface PieChartsPanelProps {
  shared: SharedSettings;
  panels: { key: string; title: string; panel: PanelState }[];
}

export function PieChartsPanel({ shared, panels }: PieChartsPanelProps) {
  return (
    <div className="scenario-comparison">
      <h3>Profit Contribution by Strategy</h3>
      <div className="pie-charts-grid">
        {panels.map(({ key, title, panel }) => {
          const config = buildConfig(shared, panel);
          const result = simulate(config);
          const data = result.attribution
            .filter((a) => a.profit > 0)
            .map((a, i) => ({
              id: a.strategyId,
              label: a.strategyName,
              value: a.profit,
              color: CATEGORICAL_COLORS[i % CATEGORICAL_COLORS.length],
            }));
          return <PieChart key={key} title={title} data={data} />;
        })}
      </div>
    </div>
  );
}
