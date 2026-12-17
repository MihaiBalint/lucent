import { describe, expect, it } from "vitest";
import { formatShortcut, isApplePlatform, modLabel } from "@/lib/mod-label";

describe("mod label", () => {
  it("defaults off Apple when navigator is missing", () => {
    expect(isApplePlatform(undefined)).toBe(false);
    expect(modLabel(false)).toBe("Ctrl");
    expect(modLabel(true)).toBe("⌘");
  });

  it("detects Apple from userAgentData.platform", () => {
    expect(isApplePlatform({ userAgentData: { platform: "macOS" } })).toBe(true);
    expect(isApplePlatform({ userAgentData: { platform: "Windows" } })).toBe(false);
  });

  it("falls back to navigator.platform then userAgent", () => {
    expect(isApplePlatform({ platform: "MacIntel" })).toBe(true);
    expect(isApplePlatform({ platform: "Win32" })).toBe(false);
    expect(isApplePlatform({ platform: "", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" })).toBe(true);
  });

  it("formats shortcuts without wrapping gaps on Apple", () => {
    expect(formatShortcut("⌘", "K")).toBe("⌘K");
    expect(formatShortcut("Ctrl", "K")).toBe("Ctrl K");
    expect(formatShortcut("⌘", "Shift O")).toBe("⌘Shift O");
    expect(formatShortcut("Ctrl", "Shift O")).toBe("Ctrl Shift O");
  });
});
