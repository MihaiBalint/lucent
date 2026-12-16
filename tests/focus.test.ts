import { describe, expect, it } from "vitest";
import { wrapTab } from "@/lib/focus";

describe("dialog focus", () => {
  it("wraps tab at both ends", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }] as unknown as HTMLElement[];
    expect(wrapTab(items, false, items[2])).toBe(items[0]);
    expect(wrapTab(items, true, items[0])).toBe(items[2]);
    expect(wrapTab(items, false, items[0])).toBeNull();
  });
});