import { safeImageSrc } from "./safe-url";

export interface GalleryItem {
  src: string;
  alt: string;
  caption?: string;
}

export function parseGallery(source: string): GalleryItem[] | null {
  try {
    const parsed = JSON.parse(source) as unknown;
    const list = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed.images) ? parsed.images : null;
    if (!list) return null;
    const items: GalleryItem[] = [];
    for (const entry of list.slice(0, 12)) {
      if (!isRecord(entry)) continue;
      const src = safeImageSrc(typeof entry.src === "string" ? entry.src : "");
      if (!src) continue;
      items.push({
        src,
        alt: typeof entry.alt === "string" && entry.alt.trim() ? entry.alt.slice(0, 140) : "Image",
        caption: typeof entry.caption === "string" ? entry.caption.slice(0, 180) : undefined,
      });
    }
    return items.length ? items : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
