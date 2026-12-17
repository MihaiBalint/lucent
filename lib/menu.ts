import type { WindowMode } from "@/lib/windows";

export type MenuSurface = "sidebar" | "window" | "pane";

export interface MenuBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChatMenuEntry {
  id: "share" | "export-markdown" | "export-json" | "rename" | "pin" | "layout" | "delete";
  label: string;
  group: number;
  danger?: boolean;
}

export function layoutActionLabel(surface: MenuSurface, mode: WindowMode | null): string {
  if (surface === "window" || mode === "floating") return "Maximize";
  if (surface === "pane" || mode === "maximized") return "Restore down";
  return "Open in window";
}

export function chatMenuModel(input: { pinned: boolean; layoutLabel: string; confirming: boolean }): ChatMenuEntry[] {
  return [
    { id: "share", label: "Share", group: 0 },
    { id: "export-markdown", label: "Export Markdown", group: 0 },
    { id: "export-json", label: "Export JSON", group: 0 },
    { id: "rename", label: "Rename", group: 1 },
    { id: "pin", label: input.pinned ? "Unpin" : "Pin", group: 1 },
    { id: "layout", label: input.layoutLabel, group: 2 },
    { id: "delete", label: input.confirming ? "Confirm delete" : "Delete", group: 3, danger: true },
  ];
}

export function menuTypeaheadIndex(labels: string[], query: string, current: number): number {
  const q = query.toLowerCase();
  if (!q || labels.length === 0) return current;
  const start = q.length > 1 ? 0 : 1;
  for (let step = start; step < labels.length + start; step += 1) {
    const index = (current + step) % labels.length;
    if (labels[index]?.toLowerCase().startsWith(q)) return index;
  }
  return current;
}

export function placeMenu(anchor: MenuBox, menu: { width: number; height: number }, frame: MenuBox, viewport: MenuBox, gap = 4) {
  const view = { left: viewport.x, top: viewport.y, right: viewport.x + viewport.width, bottom: viewport.y + viewport.height };
  const room = {
    left: Math.max(view.left, frame.x),
    top: Math.max(view.top, frame.y),
    right: Math.min(view.right, frame.x + frame.width),
    bottom: Math.min(view.bottom, frame.y + frame.height),
  };
  const fits = menu.height <= room.bottom - room.top && menu.width <= room.right - room.left;
  const clamp = fits ? room : view;
  let top = anchor.y + anchor.height + gap;
  const above = anchor.y - gap - menu.height;
  if (top + menu.height > clamp.bottom && above >= clamp.top) top = above;
  else if (top + menu.height > clamp.bottom) top = Math.max(clamp.top, clamp.bottom - menu.height);
  if (top < clamp.top) top = clamp.top;
  let left = anchor.x + anchor.width - menu.width;
  if (left + menu.width > clamp.right) left = clamp.right - menu.width;
  if (left < clamp.left) left = clamp.left;
  return { top, left };
}
