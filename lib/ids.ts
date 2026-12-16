export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function titleFrom(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (!line) return "New chat";
  return line.length > 48 ? `${line.slice(0, 47)}…` : line;
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTiming(startedAt?: number, firstTokenAt?: number, completedAt?: number): string | null {
  if (!startedAt || !completedAt || completedAt < startedAt) return null;
  const total = (completedAt - startedAt) / 1000;
  if (firstTokenAt && firstTokenAt >= startedAt) {
    const ttft = (firstTokenAt - startedAt) / 1000;
    return `${ttft.toFixed(1)}s to first token · ${total.toFixed(1)}s`;
  }
  return `${total.toFixed(1)}s`;
}
