export function compareCells(a: string, b: string): number {
  const left = numeric(a);
  const right = numeric(b);
  if (left !== null && right !== null) return left - right;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function numeric(value: string): number | null {
  const cleaned = value.trim().replace(/,/g, "").replace(/%$/, "");
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}
