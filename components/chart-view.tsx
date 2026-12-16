"use client";

import { useMemo, useState } from "react";
import { layoutChart, parseChartSource, type ChartMarkShape } from "@/lib/chart";

export function ChartView({ source }: { source: string }) {
  const chart = useMemo(() => parseChartSource(source), [source]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [tip, setTip] = useState<string | null>(null);
  if (!chart) {
    return <pre className="pending-block">{source}</pre>;
  }
  const layout = layoutChart(chart, new Set(hidden));
  const legend = layout.legend.filter((item) => item.series !== "Series" || layout.legend.length > 1);

  function toggle(series: string) {
    setHidden((current) => (current.includes(series) ? current.filter((item) => item !== series) : [...current, series]));
  }

  return (
    <figure className="chart-card">
      <div className="chart-head">
        <figcaption>{chart.title || "Chart"}</figcaption>
        {tip && <span className="chart-tip">{tip}</span>}
      </div>
      <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={chart.title || "Chart"}>
        {chart.mark !== "arc" &&
          layout.yTicks.map((tick) => (
            <g key={`${tick.value}`}>
              <line className="chart-grid" x1={layout.plot.left} x2={layout.plot.right} y1={tick.y} y2={tick.y} />
              <text className="chart-label" x={layout.plot.left - 8} y={tick.y + 4} textAnchor="end">
                {tick.label}
              </text>
            </g>
          ))}
        {layout.marks.map((mark, index) => (
          <Mark key={index} mark={mark} onTip={setTip} />
        ))}
        {layout.xTicks.map((tick) => (
          <text key={tick.label + tick.x} className="chart-label" x={tick.x} y={layout.height - 18} textAnchor="middle">
            {tick.label}
          </text>
        ))}
      </svg>
      {legend.length > 0 && (
        <div className="chart-legend">
          {legend.map((item) => (
            <button
              key={item.series}
              type="button"
              aria-pressed={!hidden.includes(item.series)}
              className={hidden.includes(item.series) ? "is-off" : ""}
              onClick={() => toggle(item.series)}
            >
              <i style={{ background: item.color }} />
              {item.series}
            </button>
          ))}
        </div>
      )}
      <div className="sr-only">
      <table>
        <caption>{chart.title || "Chart data"}</caption>
        <thead>
          <tr>
            <th>{chart.xField}</th>
            <th>{chart.yField}</th>
            {chart.colorField && <th>{chart.colorField}</th>}
          </tr>
        </thead>
        <tbody>
          {chart.rows.map((row, index) => (
            <tr key={`${row.series}-${row.x}-${index}`}>
              <td>{row.x}</td>
              <td>{row.y}</td>
              {chart.colorField && <td>{row.series}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}

function Mark({ mark, onTip }: { mark: ChartMarkShape; onTip: (tip: string | null) => void }) {
  if (mark.kind === "bar") {
    return (
      <rect
        x={mark.x}
        y={mark.y}
        width={Math.max(mark.w, 1)}
        height={mark.h}
        rx={4}
        fill={mark.color}
        onMouseEnter={() => onTip(mark.tip)}
        onMouseLeave={() => onTip(null)}
      >
        <title>{mark.tip}</title>
      </rect>
    );
  }
  if (mark.kind === "line") {
    return (
      <g>
        {mark.area && <path d={mark.area} fill={mark.color} opacity={0.16} />}
        <path d={mark.d} fill="none" stroke={mark.color} strokeWidth={2.4} />
      </g>
    );
  }
  if (mark.kind === "dot") {
    return (
      <circle cx={mark.cx} cy={mark.cy} r={4} fill={mark.color} onMouseEnter={() => onTip(mark.tip)} onMouseLeave={() => onTip(null)}>
        <title>{mark.tip}</title>
      </circle>
    );
  }
  return (
    <path d={mark.d} fill={mark.color} onMouseEnter={() => onTip(mark.tip)} onMouseLeave={() => onTip(null)}>
      <title>{mark.tip}</title>
    </path>
  );
}
