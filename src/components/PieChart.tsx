import { formatINR, formatPct } from "../lib/format";

export interface PieDatum {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface PieChartProps {
  title: string;
  data: PieDatum[];
  size?: number;
}

const CX = 100;
const CY = 100;
const R = 80;

function arcPath(startAngle: number, endAngle: number): string {
  const start = {
    x: CX + R * Math.cos(startAngle),
    y: CY + R * Math.sin(startAngle),
  };
  const end = {
    x: CX + R * Math.cos(endAngle),
    y: CY + R * Math.sin(endAngle),
  };
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${CX} ${CY} L ${start.x} ${start.y} A ${R} ${R} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

export function PieChart({ title, data, size = 220 }: PieChartProps) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const positive = data.filter((d) => d.value > 0);

  let cursor = -Math.PI / 2;
  const slices = positive.map((d) => {
    const fraction = total > 0 ? d.value / total : 0;
    const startAngle = cursor;
    const endAngle = cursor + fraction * 2 * Math.PI;
    cursor = endAngle;
    return { ...d, fraction, path: fraction >= 0.999 ? null : arcPath(startAngle, endAngle) };
  });

  return (
    <div className="pie-chart-block">
      <h4 className="chart-title">{title}</h4>
      {total <= 0 ? (
        <p className="methodology-note">No profit generated yet to break down.</p>
      ) : (
        <div className="pie-chart-row">
          <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title}>
            {slices.length === 1 ? (
              <circle cx={CX} cy={CY} r={R} fill={slices[0].color} />
            ) : (
              slices.map((s) => <path key={s.id} d={s.path!} fill={s.color} stroke="var(--chart-surface)" strokeWidth={2} />)
            )}
          </svg>
          <div className="pie-chart-legend">
            {slices.map((s) => (
              <div key={s.id} className="chart-legend__item">
                <span className="chart-legend__swatch" style={{ background: s.color }} />
                <span>
                  {s.label}: <strong>{formatPct(s.fraction)}</strong> ({formatINR(s.value)})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
