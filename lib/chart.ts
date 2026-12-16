export const CHART_COLORS = ["#4f46e5", "#0f766e", "#d97706", "#e11d48", "#0284c7", "#7c3aed", "#4d7c0f"];

export type ChartMark = "bar" | "line" | "area" | "point" | "arc";

export interface NormChart {
  title?: string;
  mark: ChartMark;
  xField: string;
  yField: string;
  colorField?: string;
  xTitle?: string;
  yTitle?: string;
  rows: { x: string; y: number; series: string }[];
}

export interface ChartLayout {
  width: number;
  height: number;
  title?: string;
  marks: ChartMarkShape[];
  xTicks: { x: number; label: string }[];
  yTicks: { y: number; label: string; value: number }[];
  legend: { series: string; color: string }[];
  plot: { left: number; right: number; top: number; bottom: number };
  yZero: number;
}

export type ChartMarkShape =
  | { kind: "bar"; x: number; y: number; w: number; h: number; color: string; tip: string; series: string }
  | { kind: "line"; series: string; color: string; d: string; area?: string }
  | { kind: "dot"; cx: number; cy: number; color: string; tip: string; series: string }
  | { kind: "arc"; d: string; color: string; tip: string; series: string; lx: number; ly: number };

const MARKS = new Set<ChartMark>(["bar", "line", "area", "point", "arc"]);

export function normalizeChart(input: unknown): NormChart | null {
  if (!input || typeof input !== "object") return null;
  const source = input as Record<string, unknown>;
  const encoding = isRecord(source.encoding) ? source.encoding : null;
  const xEnc = encoding && isRecord(encoding.x) ? encoding.x : null;
  const yEnc = encoding && isRecord(encoding.y) ? encoding.y : null;
  const colorEnc = encoding && isRecord(encoding.color) ? encoding.color : null;
  const xField = stringField(xEnc?.field) || stringField(source.x);
  const yField = stringField(yEnc?.field) || stringField(source.y);
  const colorField = stringField(colorEnc?.field) || stringField(source.color) || undefined;
  const mark = normalizeMark(source.mark);
  if (!mark || !xField || !yField) return null;

  const values = extractValues(source.data);
  if (!values) return null;
  const rows: NormChart["rows"] = [];
  for (const value of values.slice(0, 240)) {
    if (!isRecord(value)) continue;
    const y = Number(value[yField]);
    if (!Number.isFinite(y)) continue;
    const xRaw = value[xField];
    const x = xRaw === undefined || xRaw === null ? "" : String(xRaw);
    const series =
      colorField && value[colorField] !== undefined ? String(value[colorField]) : mark === "arc" ? x : "Series";
    rows.push({ x, y, series });
  }
  if (!rows.length) return null;
  const title = typeof source.title === "string" ? source.title.slice(0, 120) : undefined;
  return {
    title,
    mark,
    xField,
    yField,
    colorField,
    xTitle: stringField(xEnc?.title) || xField,
    yTitle: stringField(yEnc?.title) || yField,
    rows,
  };
}

export function parseChartSource(source: string): NormChart | null {
  try {
    return normalizeChart(JSON.parse(source));
  } catch {
    return null;
  }
}

export function layoutChart(chart: NormChart, hidden: ReadonlySet<string> = new Set()): ChartLayout {
  const width = 720;
  const height = chart.mark === "arc" ? 360 : 380;
  const plot = { left: 56, right: width - 20, top: chart.title ? 42 : 24, bottom: height - (chart.mark === "arc" ? 28 : 52) };
  const series = unique(chart.rows.map((row) => row.series)).filter((name) => !hidden.has(name));
  const legend = unique(chart.rows.map((row) => row.series)).map((name, index) => ({
    series: name,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));
  const colorOf = new Map(legend.map((item) => [item.series, item.color]));
  const visible = chart.rows.filter((row) => !hidden.has(row.series));

  if (chart.mark === "arc") {
    return {
      width,
      height,
      title: chart.title,
      marks: layoutArcs(visible, colorOf, width, height),
      xTicks: [],
      yTicks: [],
      legend,
      plot,
      yZero: 0,
    };
  }

  const categories = unique(visible.map((row) => row.x));
  const values = visible.map((row) => row.y);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values, 1);
  const span = max - min || 1;
  const yOf = (value: number) => plot.bottom - ((value - min) / span) * (plot.bottom - plot.top);
  const yZero = yOf(0);
  const yTicks = tickValues(min, max).map((value) => ({ y: yOf(value), label: formatTick(value), value }));
  const band = (plot.right - plot.left) / Math.max(categories.length, 1);
  const xTicks = categories.map((label, index) => ({ x: plot.left + band * index + band / 2, label }));

  const marks: ChartMarkShape[] = [];
  if (chart.mark === "bar") {
    const grouped = series.length > 1;
    categories.forEach((category, categoryIndex) => {
      const inBand = visible.filter((row) => row.x === category);
      const count = Math.max(inBand.length, 1);
      inBand.forEach((row, rowIndex) => {
        const slot = grouped ? band / (count + 0.4) : band * 0.62;
        const offset = grouped ? (rowIndex - (count - 1) / 2) * slot : 0;
        const x = plot.left + band * categoryIndex + band / 2 + offset - slot / 2;
        const y = Math.min(yOf(row.y), yZero);
        const h = Math.max(Math.abs(yOf(row.y) - yZero), 1);
        marks.push({
          kind: "bar",
          x,
          y,
          w: slot,
          h,
          color: colorOf.get(row.series) ?? CHART_COLORS[0],
          tip: `${row.series}: ${row.x} · ${row.y}`,
          series: row.series,
        });
      });
    });
  } else {
    for (const name of series) {
      const points = categories
        .map((category) => visible.find((row) => row.series === name && row.x === category))
        .map((row, index) => (row ? { x: plot.left + band * index + band / 2, y: yOf(row.y), row } : null))
        .filter((point): point is { x: number; y: number; row: NormChart["rows"][number] } => Boolean(point));
      if (!points.length) continue;
      const d = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
      const color = colorOf.get(name) ?? CHART_COLORS[0];
      if (chart.mark === "line" || chart.mark === "area") {
        const area =
          chart.mark === "area"
            ? `${d} L${points[points.length - 1].x.toFixed(1)} ${yZero.toFixed(1)} L${points[0].x.toFixed(1)} ${yZero.toFixed(1)} Z`
            : undefined;
        marks.push({ kind: "line", series: name, color, d, area });
      }
      if (chart.mark === "point" || chart.mark === "line" || chart.mark === "area") {
        for (const point of points) {
          marks.push({
            kind: "dot",
            cx: point.x,
            cy: point.y,
            color,
            tip: `${name}: ${point.row.x} · ${point.row.y}`,
            series: name,
          });
        }
      }
    }
  }

  return { width, height, title: chart.title, marks, xTicks, yTicks, legend, plot, yZero };
}

function layoutArcs(
  rows: NormChart["rows"],
  colorOf: Map<string, string>,
  width: number,
  height: number,
): ChartMarkShape[] {
  const total = rows.reduce((sum, row) => sum + Math.max(row.y, 0), 0) || 1;
  let angle = -Math.PI / 2;
  const cx = width / 2 - 40;
  const cy = height / 2 + 8;
  const radius = 110;
  return rows.map((row) => {
    const slice = (Math.max(row.y, 0) / total) * Math.PI * 2;
    const start = angle;
    const end = angle + slice;
    angle = end;
    const large = slice > Math.PI ? 1 : 0;
    const x1 = cx + radius * Math.cos(start);
    const y1 = cy + radius * Math.sin(start);
    const x2 = cx + radius * Math.cos(end);
    const y2 = cy + radius * Math.sin(end);
    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
    const mid = (start + end) / 2;
    return {
      kind: "arc" as const,
      d,
      color: colorOf.get(row.series === "Series" ? row.x : row.series) ?? colorOf.get(row.x) ?? CHART_COLORS[0],
      tip: `${row.x}: ${row.y}`,
      series: row.series === "Series" ? row.x : row.series,
      lx: cx + Math.cos(mid) * (radius + 18),
      ly: cy + Math.sin(mid) * (radius + 18),
    };
  });
}

function extractValues(data: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(data)) return data.filter(isRecord);
  if (!isRecord(data)) return null;
  if (Array.isArray(data.values)) return data.values.filter(isRecord);
  return null;
}

function normalizeMark(mark: unknown): ChartMark | null {
  if (typeof mark === "string" && MARKS.has(mark as ChartMark)) return mark as ChartMark;
  if (isRecord(mark) && typeof mark.type === "string" && MARKS.has(mark.type as ChartMark)) return mark.type as ChartMark;
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function tickValues(min: number, max: number): number[] {
  const span = max - min || 1;
  const step = niceStep(span / 4);
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max + step / 10 && ticks.length < 6; value += step) {
    ticks.push(Number(value.toFixed(6)));
  }
  if (!ticks.length) ticks.push(min, max);
  return ticks;
}

function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1e-6)));
  const fraction = rough / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

function formatTick(value: number): string {
  if (Math.abs(value) >= 1000) return `${Math.round(value)}`;
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 10) / 10);
}
