import { describe, expect, it } from "vitest";
import { composerDomId, focusComposerCaret, pointerSelection, shouldFocusWindowComposer, wrapTab } from "@/lib/focus";

const ready = {
  viewportWidth: 1280,
  pointerType: "mouse",
  dialogOpen: false,
  menuOpen: false,
  interactive: false,
  selection: "",
  reason: "pointer" as const,
};

describe("dialog focus", () => {
  it("wraps tab at both ends", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }] as unknown as HTMLElement[];
    expect(wrapTab(items, false, items[2])).toBe(items[0]);
    expect(wrapTab(items, true, items[0])).toBe(items[2]);
    expect(wrapTab(items, false, items[0])).toBeNull();
  });
});

describe("window composer focus", () => {
  it("focuses a switched window and puts the caret at the end of the draft", () => {
    expect(shouldFocusWindowComposer({ ...ready, reason: "switch" })).toBe(true);
    expect(composerDomId("win-b", null)).toBe("composer-win-b");
    expect(composerDomId("win-a", "win-a")).toBe("composer-input");
    expect(composerDomId("win-b", "win-a")).not.toBe("composer-input");
    const calls: string[] = [];
    const field = {
      value: "draft text",
      focus: () => calls.push("focus"),
      setSelectionRange: (start: number, end: number) => calls.push(`${start}:${end}`),
    };
    expect(focusComposerCaret(field)).toEqual({ start: 10, end: 10 });
    expect(calls).toEqual(["focus", "10:10"]);
  });

  it("leaves the composer alone for a selection, a control, a dialog, or a phone", () => {
    expect(shouldFocusWindowComposer({ ...ready, selection: "alpha only" })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, interactive: true })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, dialogOpen: true, reason: "switch" })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, menuOpen: true })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, viewportWidth: 390, reason: "switch" })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, pointerType: "touch", reason: "switch" })).toBe(false);
    expect(shouldFocusWindowComposer({ ...ready, selection: "   " })).toBe(true);
    expect(pointerSelection("alpha only", true)).toBe("alpha only");
    expect(pointerSelection("alpha only", false)).toBe("");
  });
});
