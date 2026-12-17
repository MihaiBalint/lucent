/** Apple vs other modifier key labels. SSR-safe helpers live here for tests. */

type NavigatorLike = {
  userAgentData?: { platform?: string };
  platform?: string;
  userAgent?: string;
};

export function isApplePlatform(nav: NavigatorLike | undefined = typeof navigator === "undefined" ? undefined : navigator): boolean {
  if (!nav) return false;
  const platform = nav.userAgentData?.platform || nav.platform || "";
  if (platform) return /Mac|iPhone|iPad|iPod/i.test(platform);
  return /Mac|iPhone|iPad|iPod/i.test(nav.userAgent ?? "");
}

/** Modifier glyph/word. Default is Ctrl until the client detects Apple. */
export function modLabel(apple: boolean): "⌘" | "Ctrl" {
  return apple ? "⌘" : "Ctrl";
}

/**
 * Format a shortcut for badges and hints.
 * Apple: `⌘K`, `⌘Shift O`. Elsewhere: `Ctrl K`, `Ctrl Shift O`.
 */
export function formatShortcut(mod: "⌘" | "Ctrl" | string, keys: string): string {
  const rest = keys.trim();
  if (!rest) return mod;
  if (mod === "⌘") return `⌘${rest}`;
  return `${mod} ${rest}`;
}
