export const WINDOW_MIN_WIDTH = 320;
export const WINDOW_MIN_HEIGHT = 260;

export type WindowMode = "maximized" | "floating";
export type ResizeEdge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChatWindow extends WindowRect {
  threadId: string;
  mode: WindowMode;
  z: number;
}

export interface StageSize {
  width: number;
  height: number;
}

export interface WindowLayout {
  placed: boolean;
  windows: ChatWindow[];
}

const MODES = new Set<WindowMode>(["maximized", "floating"]);

export function emptyLayout(): WindowLayout {
  return { placed: false, windows: [] };
}

function finite(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readWindow(item: unknown, fallbackZ: number): ChatWindow | null {
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;
  if (typeof record.threadId !== "string" || !record.threadId) return null;
  if (record.mode === "minimized" || record.mode === "dock") return null;
  const mode = record.mode;
  if (typeof mode !== "string" || !MODES.has(mode as WindowMode)) return null;
  return {
    threadId: record.threadId,
    mode: mode as WindowMode,
    x: finite(record.x, 24),
    y: finite(record.y, 24),
    width: finite(record.width, 480),
    height: finite(record.height, 560),
    z: finite(record.z, fallbackZ),
  };
}

export function clampRect(rect: WindowRect, stage: StageSize): WindowRect {
  if (stage.width <= 0 || stage.height <= 0) return { x: 0, y: 0, width: 0, height: 0 };
  const width = Math.min(Math.max(rect.width, Math.min(WINDOW_MIN_WIDTH, stage.width)), stage.width);
  const height = Math.min(Math.max(rect.height, Math.min(WINDOW_MIN_HEIGHT, stage.height)), stage.height);
  return {
    width,
    height,
    x: Math.min(Math.max(0, rect.x), Math.max(0, stage.width - width)),
    y: Math.min(Math.max(0, rect.y), Math.max(0, stage.height - height)),
  };
}

export function resizeBy(start: WindowRect, edge: ResizeEdge, dx: number, dy: number, stage: StageSize): WindowRect {
  let x = start.x;
  let y = start.y;
  let width = start.width;
  let height = start.height;
  if (edge.includes("e")) width = start.width + dx;
  if (edge.includes("s")) height = start.height + dy;
  if (edge.includes("w")) {
    width = start.width - dx;
    x = start.x + start.width - width;
  }
  if (edge.includes("n")) {
    height = start.height - dy;
    y = start.y + start.height - height;
  }
  const minW = Math.min(WINDOW_MIN_WIDTH, stage.width);
  const minH = Math.min(WINDOW_MIN_HEIGHT, stage.height);
  if (width < minW) {
    if (edge.includes("w")) x -= minW - width;
    width = minW;
  }
  if (height < minH) {
    if (edge.includes("n")) y -= minH - height;
    height = minH;
  }
  return clampRect({ x, y, width, height }, stage);
}

export function defaultRect(stage: StageSize, index: number): WindowRect {
  const width = Math.min(480, Math.max(stage.width - 32, 0));
  const height = Math.min(560, Math.max(stage.height - 32, 0));
  const shift = (index % 6) * 56;
  return clampRect({ x: 24 + shift, y: 24 + shift, width, height }, stage);
}

function peakZ(windows: ChatWindow[]) {
  return windows.reduce((peak, window) => Math.max(peak, window.z), 0);
}

function upsert(windows: ChatWindow[], next: ChatWindow) {
  return [...windows.filter((window) => window.threadId !== next.threadId), next];
}

function demoteOthers(windows: ChatWindow[], threadId: string) {
  return windows.map((window) =>
    window.mode === "maximized" && window.threadId !== threadId ? { ...window, mode: "floating" as const } : window,
  );
}

export function findWindow(windows: ChatWindow[], threadId: string) {
  return windows.find((window) => window.threadId === threadId) ?? null;
}

export function bringToFront(windows: ChatWindow[], threadId: string) {
  const existing = findWindow(windows, threadId);
  if (!existing) return windows;
  const max = peakZ(windows);
  if (existing.z === max) return windows;
  return upsert(windows, { ...existing, z: max + 1 });
}

export function openMain(layout: WindowLayout, threadId: string, stage: StageSize): WindowLayout {
  const existing = findWindow(layout.windows, threadId);
  const rect = existing ?? { ...defaultRect(stage, layout.windows.length), z: peakZ(layout.windows) + 1 };
  const next: ChatWindow = {
    threadId,
    mode: "maximized",
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    z: existing?.z ?? rect.z,
  };
  return { placed: true, windows: demoteOthers(upsert(layout.windows, next), threadId) };
}

export function openFloating(layout: WindowLayout, threadId: string, stage: StageSize): WindowLayout {
  const existing = findWindow(layout.windows, threadId);
  if (existing?.mode === "floating") return { placed: true, windows: bringToFront(layout.windows, threadId) };
  const rect = existing ?? defaultRect(stage, layout.windows.length);
  const next: ChatWindow = {
    ...clampRect(rect, stage),
    threadId,
    mode: "floating",
    z: peakZ(layout.windows) + 1,
  };
  return { placed: true, windows: upsert(layout.windows, next) };
}

export function maximizeWindow(layout: WindowLayout, threadId: string, stage: StageSize) {
  return openMain(layout, threadId, stage);
}

export function restoreWindow(layout: WindowLayout, threadId: string, stage: StageSize) {
  return openFloating(layout, threadId, stage);
}

export function toggleMaximize(layout: WindowLayout, threadId: string, stage: StageSize) {
  const existing = findWindow(layout.windows, threadId);
  if (existing?.mode === "maximized") return restoreWindow(layout, threadId, stage);
  return maximizeWindow(layout, threadId, stage);
}

export function closeWindow(layout: WindowLayout, threadId: string): WindowLayout {
  return { placed: true, windows: layout.windows.filter((window) => window.threadId !== threadId) };
}

export function moveWindow(layout: WindowLayout, threadId: string, x: number, y: number, stage: StageSize): WindowLayout {
  return placeWindow(layout, threadId, { x, y, width: findWindow(layout.windows, threadId)?.width ?? 0, height: findWindow(layout.windows, threadId)?.height ?? 0 }, stage);
}

export function placeWindow(layout: WindowLayout, threadId: string, rect: WindowRect, stage: StageSize): WindowLayout {
  const existing = findWindow(layout.windows, threadId);
  if (!existing) return layout;
  return { ...layout, windows: upsert(layout.windows, { ...existing, ...clampRect({ ...existing, ...rect }, stage) }) };
}

export function resizeWindow(layout: WindowLayout, threadId: string, edge: ResizeEdge, dx: number, dy: number, stage: StageSize, start: WindowRect): WindowLayout {
  const existing = findWindow(layout.windows, threadId);
  if (!existing) return layout;
  return { ...layout, windows: upsert(layout.windows, { ...existing, ...resizeBy(start, edge, dx, dy, stage) }) };
}

export function placeNewChat(layout: WindowLayout): WindowLayout {
  return {
    placed: layout.placed,
    windows: layout.windows.map((window) => (window.mode === "maximized" ? { ...window, mode: "floating" } : window)),
  };
}

export function pruneWindows(layout: WindowLayout, threadIds: ReadonlySet<string>): WindowLayout {
  const windows = layout.windows.filter((window) => threadIds.has(window.threadId));
  return windows.length === layout.windows.length ? layout : { ...layout, windows };
}

export function clampFloating(layout: WindowLayout, stage: StageSize): WindowLayout {
  let changed = false;
  const windows = layout.windows.map((window) => {
    if (window.mode !== "floating") return window;
    const next = clampRect(window, stage);
    if (next.x === window.x && next.y === window.y && next.width === window.width && next.height === window.height) return window;
    changed = true;
    return { ...window, ...next };
  });
  return changed ? { ...layout, windows } : layout;
}

export function parseLayout(raw: unknown): WindowLayout {
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray((raw as { windows?: unknown }).windows)
      ? (raw as { placed?: unknown; windows: unknown[] })
      : { placed: Array.isArray(raw) && raw.length > 0, windows: Array.isArray(raw) ? raw : [] };
  const windows: ChatWindow[] = [];
  const seen = new Set<string>();
  for (const item of source.windows) {
    const window = readWindow(item, windows.length + 1);
    if (!window || seen.has(window.threadId)) continue;
    seen.add(window.threadId);
    windows.push(window);
  }
  let maximized = false;
  const normalized = windows.map((window) => {
    if (window.mode !== "maximized") return window;
    if (maximized) return { ...window, mode: "floating" as const };
    maximized = true;
    return window;
  });
  return { placed: Boolean(source.placed) || normalized.length > 0, windows: normalized };
}

export function maximizedOf(windows: ChatWindow[]) {
  return windows.find((window) => window.mode === "maximized") ?? null;
}

export function floatingOf(windows: ChatWindow[]) {
  return windows.filter((window) => window.mode === "floating").sort((a, b) => a.z - b.z);
}

export function cycleWindowId(windows: ChatWindow[], activeId: string | null, direction: 1 | -1): string | null {
  const ordered = [...windows].sort((a, b) => a.z - b.z || a.threadId.localeCompare(b.threadId));
  if (!ordered.length) return null;
  const found = ordered.findIndex((window) => window.threadId === activeId);
  const index = found === -1 ? (direction === 1 ? -1 : 0) : found;
  return ordered[(index + direction + ordered.length) % ordered.length]?.threadId ?? null;
}

export function cascadeWindows(layout: WindowLayout, stage: StageSize): WindowLayout {
  const floats = floatingOf(layout.windows);
  if (floats.length < 2) return layout;
  return {
    ...layout,
    windows: layout.windows.map((window) => {
      if (window.mode !== "floating") return window;
      const index = floats.findIndex((item) => item.threadId === window.threadId);
      return { ...window, ...defaultRect(stage, index) };
    }),
  };
}
