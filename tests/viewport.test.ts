import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readVisualViewport } from "@/lib/viewport";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

describe("viewport lock", () => {
  it("sizes the shell from the visual viewport", () => {
    expect(readVisualViewport({ height: 640.4, offsetTop: 12.2 }, 800)).toEqual({ height: 640, offset: 12 });
    expect(readVisualViewport(null, 812)).toEqual({ height: 812, offset: 0 });
  });

  it("keeps document scroll off and leaves scrolling to the panes", () => {
    expect(css).toContain("overflow: clip");
    expect(css).toContain("overscroll-behavior: none");
    expect(css).toContain("clip-path: inset(50%)");
    expect(css).toContain("position: fixed");
    expect(css).toContain("height: var(--vv-height, 100dvh)");
    expect(css).not.toContain("min-height: 100dvh");
    expect(css).toMatch(/\.thread-scroll, \.transcript[\s\S]*overscroll-behavior: contain/);
    expect(css).toMatch(/\.transcript \{[^}]*min-height: 0/);
    expect(css).toMatch(/@media \(max-width: 767px\)[\s\S]*font-size: 16px/);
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