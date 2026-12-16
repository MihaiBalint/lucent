export type VideoEmbed =
  | { kind: "file"; src: string; title?: string }
  | { kind: "youtube"; src: string; title?: string }
  | { kind: "vimeo"; src: string; title?: string };

export function parseVideo(source: string): VideoEmbed | null {
  const trimmed = source.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const src = typeof json.src === "string" ? json.src : typeof json.url === "string" ? json.url : "";
      const title = typeof json.title === "string" ? json.title.slice(0, 140) : undefined;
      return classify(src, title);
    } catch {
      return null;
    }
  }
  return classify(trimmed);
}

function classify(raw: string, title?: string): VideoEmbed | null {
  const src = raw.trim();
  if (!src || src.length > 2000) return null;
  try {
    const url = new URL(src);
    if (url.username || url.password) return null;
    if (url.protocol !== "https:") return null;
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be" || host === "m.youtube.com") {
      const id = youtubeId(url);
      if (!id) return null;
      return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}`, title };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = url.pathname.split("/").filter(Boolean).pop() ?? "";
      if (!/^\d{6,12}$/.test(id)) return null;
      return { kind: "vimeo", src: `https://player.vimeo.com/video/${id}`, title };
    }
    return { kind: "file", src: url.toString(), title };
  } catch {
    return null;
  }
}

function youtubeId(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "");
  const fromQuery = url.searchParams.get("v");
  const fromPath = host === "youtu.be" ? url.pathname.slice(1) : url.pathname.split("/").filter(Boolean).pop();
  const id = host === "youtu.be" ? fromPath : fromQuery || (url.pathname.includes("/embed/") ? fromPath : null);
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return id;
}
