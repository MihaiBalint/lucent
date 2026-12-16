const IMAGE_MIME = /^image\/(png|jpeg|jpg|gif|webp|svg\+xml)$/;

export function safeHref(href: string | undefined | null): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("#") || trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    if (/^\s*javascript:/i.test(trimmed)) return null;
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.username || url.password) return null;
    if (url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:") return url.toString();
  } catch {
    return null;
  }
  return null;
}

export function safeImageSrc(src: string | undefined | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (trimmed.length > 2_000_000) return null;
  if (trimmed.startsWith("data:")) {
    const mime = trimmed.slice(5).split(/[;,]/)[0]?.toLowerCase() ?? "";
    if (!IMAGE_MIME.test(mime)) return null;
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}
