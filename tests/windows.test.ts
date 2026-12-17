import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bringToFront,
  clampRect,
  closeWindow,
  cycleWindowId,
  emptyLayout,
  floatingOf,
  maximizeWindow,
  moveWindow,
  openFloating,
  openMain,
  parseLayout,
  pruneWindows,
  resizeBy,
  restoreWindow,
  toggleMaximize,
} from "@/lib/windows";

const stage = { width: 1200, height: 800 };

describe("window layout", () => {
  it("clamps a window inside the stage and honors the minimum size", () => {
    expect(clampRect({ x: -40, y: 900, width: 2000, height: 100 }, stage)).toEqual({
      x: 0,
      y: 540,
      width: 1200,
      height: 260,
    });
    expect(clampRect({ x: 10, y: 10, width: 400, height: 300 }, { width: 200, height: 180 })).toEqual({
      x: 0,
      y: 0,
      width: 200,
      height: 180,
    });
  });

  it("resizes from a corner without leaving the stage", () => {
    const start = { x: 100, y: 80, width: 400, height: 300 };
    expect(resizeBy(start, "se", 50, 40, stage)).toEqual({ x: 100, y: 80, width: 450, height: 340 });
    expect(resizeBy(start, "w", -30, 0, stage).width).toBe(430);
    expect(resizeBy(start, "n", 0, 500, stage).height).toBe(260);
    const shoved = resizeBy({ x: 20, y: 20, width: 400, height: 300 }, "nw", -100, -100, stage);
    expect(shoved.x).toBeGreaterThanOrEqual(0);
    expect(shoved.y).toBeGreaterThanOrEqual(0);
    expect(shoved.x + shoved.width).toBeLessThanOrEqual(stage.width);
  });

  it("opens a float without replacing the maximized chat, then stacks the front window", () => {
    const main = openMain(emptyLayout(), "a", stage);
    const both = openFloating(main, "b", stage);
    expect(both.windows.find((window) => window.threadId === "a")?.mode).toBe("maximized");
    expect(floatingOf(both.windows).map((window) => window.threadId)).toEqual(["b"]);
    const raised = bringToFront(openFloating(both, "c", stage).windows, "b");
    const front = [...raised].sort((a, b) => b.z - a.z)[0];
    expect(front?.threadId).toBe("b");
    expect(bringToFront(raised, "b")).toBe(raised);
  });

  it("toggles maximize and closes a window without dropping the thread id from history", () => {
    const layout = openMain(emptyLayout(), "a", stage);
    const floating = toggleMaximize(layout, "a", stage);
    expect(floating.windows.find((window) => window.threadId === "a")?.mode).toBe("floating");
    const back = toggleMaximize(floating, "a", stage);
    expect(back.windows.filter((window) => window.mode === "maximized")).toHaveLength(1);
    expect(closeWindow(back, "a").windows).toEqual([]);
  });

  it("demotes the previous maximized window when another chat takes the pane", () => {
    const first = openMain(emptyLayout(), "a", stage);
    const second = openMain(first, "b", stage);
    expect(second.windows.find((window) => window.threadId === "a")?.mode).toBe("floating");
    expect(second.windows.find((window) => window.threadId === "b")?.mode).toBe("maximized");
  });

  it("moves and restores within the stage", () => {
    const floating = restoreWindow(openMain(emptyLayout(), "a", stage), "a", stage);
    const moved = moveWindow(floating, "a", 5000, -20, stage);
    const rect = moved.windows[0];
    expect(rect?.x).toBeGreaterThanOrEqual(0);
    expect(rect && rect.x + rect.width).toBeLessThanOrEqual(stage.width);
    expect(rect?.y).toBe(0);
  });

  it("parses saved layout and keeps a single maximized window", () => {
    const parsed = parseLayout({
      v: 1,
      placed: true,
      windows: [
        { threadId: "a", mode: "maximized", x: 1, y: 2, width: 400, height: 300, z: 1 },
        { threadId: "b", mode: "maximized", x: 3, y: 4, width: 400, height: 300, z: 2 },
        { threadId: "", mode: "floating", x: 0, y: 0, width: 10, height: 10, z: 3 },
        { nope: true },
      ],
    });
    expect(parsed.placed).toBe(true);
    expect(parsed.windows.map((window) => [window.threadId, window.mode])).toEqual([
      ["a", "maximized"],
      ["b", "floating"],
    ]);
    expect(parseLayout(null)).toEqual({ placed: false, windows: [] });
    expect(maximizeWindow(parsed, "b", stage).windows.filter((window) => window.mode === "maximized")).toHaveLength(1);
  });

  it("drops closed threads and leaves an unchanged layout alone", () => {
    const layout = openFloating(openMain(emptyLayout(), "a", stage), "b", stage);
    expect(pruneWindows(layout, new Set(["a", "b"]))).toBe(layout);
    expect(pruneWindows(layout, new Set(["a"])).windows.map((window) => window.threadId)).toEqual(["a"]);
    expect(closeWindow(layout, "b").windows.map((window) => window.threadId)).toEqual(["a"]);
  });

  it("treats a saved minimized window and the old dock as closed", () => {
    const saved = parseLayout({
      v: 1,
      placed: true,
      dock: ["hello", { threadId: "gone", mode: "dock", x: 180, y: 90, width: 400, height: 300, z: 4 }],
      windows: [
        { threadId: "a", mode: "minimized", x: 180, y: 90, width: 400, height: 300, z: 2 },
        { threadId: "b", mode: "floating", x: 12, y: 16, width: 420, height: 320, z: 3 },
      ],
    });
    expect(saved.windows.map((window) => [window.threadId, window.mode])).toEqual([["b", "floating"]]);
    expect(JSON.stringify(saved)).not.toContain("minimized");
  });

  it("cycles the open windows", () => {
    const windows = [
      { threadId: "a", mode: "floating" as const, x: 0, y: 0, width: 400, height: 300, z: 1 },
      { threadId: "b", mode: "maximized" as const, x: 0, y: 0, width: 400, height: 300, z: 2 },
    ];
    expect(cycleWindowId(windows, "a", 1)).toBe("b");
    expect(cycleWindowId(windows, "b", 1)).toBe("a");
    expect(cycleWindowId(windows, "b", -1)).toBe("a");
    expect(cycleWindowId([], null, 1)).toBeNull();
  });

  it("draws the title bar flush with the frame and themes the message scrollbar", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const title = css.match(/\.window-titlebar \{[^}]*\}/)?.[0] ?? "";
    expect(title).toContain("margin: 0");
    expect(title).toContain("border-radius: 15px 15px 0 0");
    expect(title).toContain("border-bottom: 1px solid var(--line)");
    expect(title).not.toContain("margin: 8px");
    expect(css).toMatch(/\.chat-window \{[^}]*overflow: hidden/);
    expect(css).toMatch(/\.transcript \{[^}]*scrollbar-width: thin/);
    expect(css).toContain("scrollbar-gutter: stable");
    expect(css).toContain("scrollbar-color:");
    expect(css).toMatch(/\.transcript \{[^}]*scrollbar-width: thin/);
    const frame = css.match(/\.palette, \.dialog \{[^}]*\}/)?.[0] ?? "";
    expect(frame).toContain("overflow: hidden");
    expect(frame).not.toContain("overflow: auto");
    const scroller = css.match(/\.window-scroll \{\s*flex:[^}]*\}/)?.[0] ?? "";
    expect(scroller).toContain("overflow: auto");
    expect(scroller).toContain("scrollbar-width: thin");
    expect(scroller).toContain("scrollbar-gutter: stable");
    expect(css).toContain(".window-scroll::-webkit-scrollbar-track");
    expect(css).not.toMatch(/\.dialog input \{ width: 100%; \}/);
    expect(css).toContain(':not([type="checkbox"]):not([type="range"])');
    const settings = readFileSync(new URL("../components/settings-dialog.tsx", import.meta.url), "utf8");
    expect(settings).toContain("Enter to send");
    expect(settings).toContain("setting-toggle");
    expect(settings).toContain('closeLabel="Close settings"');
    expect(settings).not.toContain(">Close<");
    expect(css).not.toContain(".dialog header button");
    const control = css.match(/\.window-titlebar \.window-controls button \{[^}]*\}/)?.[0] ?? "";
    expect(control).toContain("width: 28px");
    expect(control).toContain("height: 28px");
    expect(control).toContain("padding: 0");
    expect(control).toContain("background: transparent");
    expect(control).toContain("border-radius: 8px");
    expect(control).not.toContain("999px");
    expect(css).not.toContain(".window-dock");
    expect(css).not.toContain(".window-switcher");
    expect(css).toContain(".chat-menu");
    const app = readFileSync(new URL("../components/chat-app.tsx", import.meta.url), "utf8");
    const layer = readFileSync(new URL("../components/window-layer.tsx", import.meta.url), "utf8");
    expect(app).not.toContain("window-dock");
    expect(app).not.toContain("window-switcher");
    expect(app).not.toContain("Minimize");
    expect(layer).not.toContain("Minimize");
    expect(app).toContain("cycleWindowId");
  });
});
