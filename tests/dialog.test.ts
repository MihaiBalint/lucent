import { describe, expect, it } from "vitest";
import { backdropShouldClose } from "@/lib/dialog";

describe("dialog backdrop", () => {
  const backdrop = { id: "overlay" };
  const inside = { id: "switch" };

  it("closes only when the press and the release are both on the backdrop", () => {
    expect(backdropShouldClose(backdrop, backdrop, backdrop)).toBe(true);
    expect(backdropShouldClose(inside, inside, backdrop)).toBe(false);
    expect(backdropShouldClose(inside, backdrop, backdrop)).toBe(false);
    expect(backdropShouldClose(backdrop, inside, backdrop)).toBe(false);
    expect(backdropShouldClose(null, backdrop, backdrop)).toBe(false);
    expect(backdropShouldClose(backdrop, backdrop, null)).toBe(false);
  });
});
