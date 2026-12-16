import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readVisualViewport, shouldPinDocument } from "@/lib/viewport";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

describe("viewport lock", () => {
  it("sizes the shell from the visual viewport", () => {
    expect(readVisualViewport({ height: 640.4, width: 390.2, offsetTop: 12.2, offsetLeft: 8.6 }, 430, 800)).toEqual({
      height: 640,
      width: 390,
      offsetTop: 12,
      offsetLeft: 9,
    });
    expect(readVisualViewport(null, 390, 812)).toEqual({ height: 812, width: 390, offsetTop: 0, offsetLeft: 0 });
  });

  it("pins the document when the visual viewport shifts sideways", () => {
    expect(shouldPinDocument(0, 0)).toBe(false);
    expect(shouldPinDocument(12, 0)).toBe(true);
    expect(shouldPinDocument(0, 4)).toBe(true);
  });

  it("keeps document scroll off and leaves scrolling to the panes", () => {
    expect(css).toContain("overflow: clip");
    expect(css).toContain("overscroll-behavior: none");
    expect(css).toContain("clip-path: inset(50%)");
    expect(css).toContain("position: fixed");
    expect(css).toContain("height: var(--vv-height, 100dvh)");
    expect(css).not.toContain("min-height: 100dvh");
    expect(css).toMatch(/\.transcript, \.share-page[\s\S]*overscroll-behavior: contain/);
    expect(css).toMatch(/\.thread-scroll, \.palette[\s\S]*overscroll-behavior: contain/);
    expect(css).toMatch(/\.transcript \{[^}]*min-height: 0/);
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*font-size: 16px/);
    expect(css.indexOf("input, textarea, select { font-size: 16px; }")).toBeGreaterThan(css.indexOf("font: inherit"));
    expect(css).toContain("width: var(--vv-width, 100%)");
    expect(css).toContain("max-width: 100%");
    expect(css).toContain("touch-action: none");
    expect(css).toContain("overflow-x: hidden");
    expect(css).not.toContain("100vw");
  });

  it("keeps focus, dialogs, and accent text inside the shell", () => {
    expect(css).toContain(".search-field:focus-within, .composer:focus-within");
    expect(css).toContain("align-items: flex-start");
    expect(css).toContain("::placeholder { color: var(--muted); opacity: 1; }");
    expect(css).toContain("--accent-text:");
    expect(css).toContain("--on-accent: #1c1917");
    expect(css).toContain("--accent-fill: #0369a1");
    const scene = readFileSync(new URL("../sandbox/scene-entry.ts", import.meta.url), "utf8");
    expect(scene).toContain("if (!engaged && !event.ctrlKey && !event.metaKey) return");
    expect(scene).toContain("prefers-reduced-motion: reduce");
  });
});