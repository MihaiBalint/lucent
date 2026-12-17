import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chatMenuModel, layoutActionLabel, menuTypeaheadIndex, placeMenu } from "@/lib/menu";

const ids = ["share", "export-markdown", "export-json", "rename", "pin", "layout", "delete"];

describe("chat actions menu", () => {
  it("uses the same actions on the sidebar, a floating window, and the pane", () => {
    const sidebar = chatMenuModel({ pinned: false, layoutLabel: layoutActionLabel("sidebar", null), confirming: false });
    const floating = chatMenuModel({ pinned: false, layoutLabel: layoutActionLabel("window", "floating"), confirming: false });
    const pane = chatMenuModel({ pinned: true, layoutLabel: layoutActionLabel("pane", "maximized"), confirming: false });
    expect(sidebar.map((item) => item.id)).toEqual(ids);
    expect(floating.map((item) => item.id)).toEqual(ids);
    expect(pane.map((item) => item.id)).toEqual(ids);
    expect(sidebar.map((item) => item.label)).toEqual([
      "Share",
      "Export Markdown",
      "Export JSON",
      "Rename",
      "Pin",
      "Open in window",
      "Delete",
    ]);
    expect(floating.find((item) => item.id === "layout")?.label).toBe("Maximize");
    expect(pane.find((item) => item.id === "layout")?.label).toBe("Restore down");
    expect(pane.find((item) => item.id === "pin")?.label).toBe("Unpin");
    expect(layoutActionLabel("sidebar", "floating")).toBe("Maximize");
    expect(layoutActionLabel("sidebar", "maximized")).toBe("Restore down");
    expect(chatMenuModel({ pinned: false, layoutLabel: "Maximize", confirming: true }).find((item) => item.id === "delete")?.label).toBe("Confirm delete");

    const sidebarSource = readFileSync(new URL("../components/sidebar.tsx", import.meta.url), "utf8");
    const windowSource = readFileSync(new URL("../components/thread-actions.tsx", import.meta.url), "utf8");
    const layerSource = readFileSync(new URL("../components/window-layer.tsx", import.meta.url), "utf8");
    const paneSource = readFileSync(new URL("../components/chat-app.tsx", import.meta.url), "utf8");
    expect(sidebarSource).toContain("<ChatActionsMenu");
    expect(windowSource).toContain("<ChatActionsMenu");
    expect(layerSource).toContain("<ThreadActions");
    expect(paneSource).toContain("<ThreadActions");
    expect(sidebarSource).not.toContain("Open in pane");
    expect(windowSource).not.toContain("Open in pane");
  });

  it("moves typeahead to the next matching action", () => {
    const labels = ["Share", "Export Markdown", "Export JSON", "Rename", "Pin", "Maximize", "Delete"];
    expect(menuTypeaheadIndex(labels, "e", 0)).toBe(1);
    expect(menuTypeaheadIndex(labels, "ex", 0)).toBe(1);
    expect(menuTypeaheadIndex(labels, "p", 0)).toBe(4);
    expect(menuTypeaheadIndex(labels, "d", 4)).toBe(6);
    expect(menuTypeaheadIndex(labels, "e", 2)).toBe(1);
  });

  it("flips above the anchor and shifts to stay inside a small window", () => {
    const viewport = { x: 0, y: 0, width: 1000, height: 800 };
    const flipped = placeMenu(
      { x: 700, y: 740, width: 28, height: 28 },
      { width: 196, height: 280 },
      { x: 0, y: 0, width: 1000, height: 800 },
      viewport,
    );
    expect(flipped.top).toBe(740 - 4 - 280);
    expect(flipped.left).toBe(700 + 28 - 196);

    const shifted = placeMenu(
      { x: 200, y: 40, width: 28, height: 28 },
      { width: 180, height: 120 },
      { x: 0, y: 0, width: 220, height: 260 },
      viewport,
    );
    expect(shifted.left + 180).toBeLessThanOrEqual(220);
    expect(shifted.top).toBe(72);
    expect(shifted.left).toBeGreaterThanOrEqual(0);
  });
});
